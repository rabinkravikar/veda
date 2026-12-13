import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { isMongoConnected } from '../config/db.js';
import { AssociatedPerson, AssociatedPersonRevision } from '../models/index.js';
import { resolveKundaliBirthDate } from '../services/calendar.service.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';

const MAX_ACTIVE_ASSOCIATED_PERSONS = 100;
const validMongoId = (id) => mongoose.isValidObjectId(id);
const copy = (value) => JSON.parse(JSON.stringify(value));
const normalizeBirthDetails = (details = {}) => {
  const normalized = { ...details, locationVerified: false };
  if (!normalized.dateOfBirth) {
    return { ...normalized, gregorianDate: '', bikramSambatDate: '', conversionStatus: 'not_provided', dateConverter: '' };
  }
  const converted = resolveKundaliBirthDate(normalized.dateOfBirth, normalized.birthDateCalendar || 'ad');
  return {
    ...normalized,
    gregorianDate: converted.gregorianDate || '',
    bikramSambatDate: converted.bikramSambatDate || '',
    conversionStatus: converted.conversionStatus,
    dateConverter: converted.converter,
  };
};
const publicPerson = (record) => {
  const source = record?.toObject ? record.toObject() : record || {};
  const birthDetails = source.birthDetails?.toObject?.() || source.birthDetails || {};
  return {
    _id: String(source._id),
    name: source.name,
    relationship: source.relationship,
    gender: source.gender,
    birthDetails: { ...birthDetails, locationVerified: false },
    version: source.version,
    createdAt: source.createdAt,
    updatedAt: source.updatedAt,
    ...(source.isDeleted ? { deletedAt: source.deletedAt } : {}),
  };
};
const revisionSnapshot = (record) => {
  const person = publicPerson(record);
  return {
    name: person.name,
    relationship: person.relationship,
    gender: person.gender,
    birthDetails: person.birthDetails,
  };
};
const requireMongoPersonId = (id) => {
  if (!validMongoId(id)) throw new ApiError(404, 'Associated person not found.');
};
const findLocalPerson = (ownerId, id, { includeDeleted = false } = {}) => memoryStore.associatedPersons.find((record) =>
  String(record._id) === String(id) && String(record.owner) === String(ownerId) && (includeDeleted || record.isDeleted !== true)
);
const createLocalRevision = ({ person, ownerId, version, action, actorId, at }) => ({
  _id: `apr_${randomUUID()}`,
  person: String(person._id),
  owner: String(ownerId),
  version,
  action,
  actor: String(actorId),
  snapshot: revisionSnapshot(person),
  createdAt: at,
});
const withMongoTransaction = async (work) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => { result = await work(session); });
    return result;
  } finally {
    await session.endSession();
  }
};
const parseAdminInteger = (value, fallback, maximum) => {
  if (value === undefined || value === '') return fallback;
  if (!/^\d+$/.test(String(value))) throw new ApiError(400, 'Pagination values must be positive whole numbers.');
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) throw new ApiError(400, 'Pagination values must be positive whole numbers.');
  return Math.min(parsed, maximum);
};
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const adminPersonView = (record, fallbackOwner = null) => {
  const source = record?.toObject ? record.toObject() : record || {};
  const owner = source.owner && typeof source.owner === 'object' ? source.owner : fallbackOwner;
  return {
    ...publicPerson(source),
    owner: {
      id: String(owner?._id || source.owner || ''),
      fullName: String(owner?.fullName || ''),
      email: String(owner?.email || ''),
    },
  };
};
const adminRevisionView = (revision) => {
  const source = revision?.toObject ? revision.toObject() : revision || {};
  const actor = source.actor && typeof source.actor === 'object'
    ? source.actor
    : memoryStore.users.find((user) => String(user._id) === String(source.actor));
  return {
    id: String(source._id), version: source.version, action: source.action, snapshot: source.snapshot, createdAt: source.createdAt,
    actor: { id: String(actor?._id || source.actor || ''), fullName: String(actor?.fullName || ''), email: String(actor?.email || '') },
  };
};

export const listMyAssociatedPersons = asyncHandler(async (req, res) => {
  const records = isMongoConnected()
    ? await AssociatedPerson.find({ owner: req.user.id, isDeleted: false }).sort({ updatedAt: -1, _id: -1 }).limit(MAX_ACTIVE_ASSOCIATED_PERSONS).lean()
    : memoryStore.associatedPersons
      .filter((record) => String(record.owner) === String(req.user.id) && record.isDeleted !== true)
      .sort((left, right) => String(right.updatedAt || '').localeCompare(String(left.updatedAt || '')))
      .slice(0, MAX_ACTIVE_ASSOCIATED_PERSONS);
  return res.json(new ApiResponse(200, records.map(publicPerson), 'Associated persons loaded.'));
});

export const listAllAssociatedPersons = asyncHandler(async (req, res) => {
  const page = parseAdminInteger(req.query.page, 1, 100000);
  const pageSize = parseAdminInteger(req.query.pageSize, 25, 100);
  const includeArchived = req.query.includeArchived === 'true';
  if (req.query.includeArchived !== undefined && !['true', 'false'].includes(String(req.query.includeArchived))) {
    throw new ApiError(400, 'includeArchived must be true or false.');
  }
  const ownerId = String(req.query.ownerId || '').trim();
  if (ownerId && (!/^[A-Za-z0-9_-]{1,128}$/.test(ownerId) || (isMongoConnected() && !validMongoId(ownerId)))) {
    throw new ApiError(400, 'A valid ownerId filter is required.');
  }
  const search = String(req.query.search || '').trim();
  if (search.length > 80 || /[\u0000-\u001f\u007f]/.test(search)) throw new ApiError(400, 'Search must contain at most 80 printable characters.');
  let records;
  let totalItems;
  if (isMongoConnected()) {
    const filter = {
      ...(ownerId ? { owner: ownerId } : {}),
      ...(!includeArchived ? { isDeleted: false } : {}),
      ...(search ? { $or: [{ name: new RegExp(escapeRegex(search), 'i') }, { 'birthDetails.birthCity': new RegExp(escapeRegex(search), 'i') }] } : {}),
    };
    [totalItems, records] = await Promise.all([
      AssociatedPerson.countDocuments(filter),
      AssociatedPerson.find(filter).populate('owner', 'fullName email').sort({ updatedAt: -1, _id: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
    ]);
    records = records.map((record) => adminPersonView(record));
  } else {
    const normalizedSearch = search.toLowerCase();
    const filtered = memoryStore.associatedPersons.filter((record) => {
      if (!includeArchived && record.isDeleted === true) return false;
      if (ownerId && String(record.owner) !== ownerId) return false;
      if (!normalizedSearch) return true;
      return [record.name, record.birthDetails?.birthCity].some((value) => String(value || '').toLowerCase().includes(normalizedSearch));
    }).sort((left, right) => String(right.updatedAt || '').localeCompare(String(left.updatedAt || '')));
    totalItems = filtered.length;
    records = filtered.slice((page - 1) * pageSize, page * pageSize).map((record) => {
      const owner = memoryStore.users.find((user) => String(user._id) === String(record.owner));
      return adminPersonView(record, owner);
    });
  }
  return res.json(new ApiResponse(200, { items: records, page, pageSize, totalItems }, 'Associated-person records loaded.'));
});

export const getAdminAssociatedPersonHistory = asyncHandler(async (req, res) => {
  let revisions;
  if (isMongoConnected()) {
    requireMongoPersonId(req.params.id);
    const person = await AssociatedPerson.findById(req.params.id).select('_id').lean();
    if (!person) throw new ApiError(404, 'Associated person not found.');
    revisions = await AssociatedPersonRevision.find({ person: req.params.id }).populate('actor', 'fullName email').sort({ version: -1 }).limit(100).lean();
  } else {
    if (!memoryStore.associatedPersons.some((person) => String(person._id) === String(req.params.id))) throw new ApiError(404, 'Associated person not found.');
    revisions = memoryStore.associatedPersonRevisions.filter((revision) => String(revision.person) === String(req.params.id))
      .sort((left, right) => Number(right.version) - Number(left.version)).slice(0, 100);
  }
  return res.json(new ApiResponse(200, revisions.map(adminRevisionView)));
});

export const updateAdminAssociatedPerson = asyncHandler(async (req, res) => {
  const { version: expectedVersion, ...updates } = req.body;
  const actorId = req.user.id;
  let updated;
  if (isMongoConnected()) {
    requireMongoPersonId(req.params.id);
    updated = await withMongoTransaction(async (session) => {
      const person = await AssociatedPerson.findOne({ _id: req.params.id, isDeleted: false }).session(session);
      if (!person) throw new ApiError(404, 'Associated person not found.');
      if (person.version !== expectedVersion) throw new ApiError(409, 'This profile changed in another session. Reload it before saving.', [], 'ASSOCIATED_PERSON_VERSION_CONFLICT');
      const ownerId = String(person.owner);
      if (updates.birthDetails) person.birthDetails = normalizeBirthDetails({ ...(person.birthDetails?.toObject?.() || person.birthDetails || {}), ...updates.birthDetails });
      for (const key of ['name', 'relationship', 'gender']) if (Object.hasOwn(updates, key)) person[key] = updates[key];
      person.version += 1;
      person.updatedBy = actorId;
      await person.save({ session });
      await AssociatedPersonRevision.create([{
        person: person._id, owner: ownerId, version: person.version, action: 'updated', actor: actorId, snapshot: revisionSnapshot(person),
      }], { session });
      return person;
    });
  } else {
    const person = memoryStore.associatedPersons.find((record) => String(record._id) === String(req.params.id) && record.isDeleted !== true);
    if (!person) throw new ApiError(404, 'Associated person not found.');
    if (person.version !== expectedVersion) throw new ApiError(409, 'This profile changed in another session. Reload it before saving.', [], 'ASSOCIATED_PERSON_VERSION_CONFLICT');
    const previous = copy(person);
    const now = new Date().toISOString();
    try {
      if (updates.birthDetails) person.birthDetails = normalizeBirthDetails({ ...(person.birthDetails || {}), ...copy(updates.birthDetails) });
      for (const key of ['name', 'relationship', 'gender']) if (Object.hasOwn(updates, key)) person[key] = updates[key];
      person.version += 1;
      person.updatedBy = String(actorId);
      person.updatedAt = now;
      memoryStore.associatedPersonRevisions.unshift(createLocalRevision({ person, ownerId: person.owner, version: person.version, action: 'updated', actorId, at: now }));
      persistLocalStore();
      updated = person;
    } catch (error) {
      Object.assign(person, previous);
      throw error;
    }
  }
  return res.json(new ApiResponse(200, publicPerson(updated), 'Associated person updated by Master Admin.'));
});

export const archiveAdminAssociatedPerson = asyncHandler(async (req, res) => {
  const { version: expectedVersion } = req.body;
  const actorId = req.user.id;
  let archived;
  if (isMongoConnected()) {
    requireMongoPersonId(req.params.id);
    archived = await withMongoTransaction(async (session) => {
      const person = await AssociatedPerson.findOne({ _id: req.params.id, isDeleted: false }).session(session);
      if (!person) throw new ApiError(404, 'Associated person not found.');
      if (person.version !== expectedVersion) throw new ApiError(409, 'This profile changed in another session. Reload it before archiving.', [], 'ASSOCIATED_PERSON_VERSION_CONFLICT');
      const now = new Date();
      person.isDeleted = true;
      person.deletedAt = now;
      person.updatedBy = actorId;
      person.version += 1;
      await person.save({ session });
      await AssociatedPersonRevision.create([{
        person: person._id, owner: String(person.owner), version: person.version, action: 'deleted', actor: actorId, snapshot: revisionSnapshot(person),
      }], { session });
      return { _id: String(person._id), version: person.version, deletedAt: now.toISOString() };
    });
  } else {
    const person = memoryStore.associatedPersons.find((record) => String(record._id) === String(req.params.id) && record.isDeleted !== true);
    if (!person) throw new ApiError(404, 'Associated person not found.');
    if (person.version !== expectedVersion) throw new ApiError(409, 'This profile changed in another session. Reload it before archiving.', [], 'ASSOCIATED_PERSON_VERSION_CONFLICT');
    const previous = copy(person);
    const now = new Date().toISOString();
    try {
      person.isDeleted = true;
      person.deletedAt = now;
      person.updatedAt = now;
      person.updatedBy = String(actorId);
      person.version += 1;
      memoryStore.associatedPersonRevisions.unshift(createLocalRevision({ person, ownerId: person.owner, version: person.version, action: 'deleted', actorId, at: now }));
      persistLocalStore();
      archived = { _id: String(person._id), version: person.version, deletedAt: now };
    } catch (error) {
      Object.assign(person, previous);
      throw error;
    }
  }
  return res.json(new ApiResponse(200, archived, 'Associated person archived by Master Admin.'));
});

export const createMyAssociatedPerson = asyncHandler(async (req, res) => {
  const ownerId = req.user.id;
  let created;
  if (isMongoConnected()) {
    created = await withMongoTransaction(async (session) => {
      const count = await AssociatedPerson.countDocuments({ owner: ownerId, isDeleted: false }).session(session);
      if (count >= MAX_ACTIVE_ASSOCIATED_PERSONS) throw new ApiError(409, 'This account has reached the 100 associated-person profile limit.');
      const now = new Date();
      const [person] = await AssociatedPerson.create([{
        ...req.body,
        birthDetails: normalizeBirthDetails(req.body.birthDetails || {}),
        owner: ownerId,
        version: 1,
        isDeleted: false,
        createdBy: ownerId,
        updatedBy: ownerId,
      }], { session });
      await AssociatedPersonRevision.create([{
        person: person._id, owner: ownerId, version: 1, action: 'created', actor: ownerId,
        snapshot: revisionSnapshot(person),
      }], { session });
      return person;
    });
  } else {
    const count = memoryStore.associatedPersons.filter((record) => String(record.owner) === String(ownerId) && record.isDeleted !== true).length;
    if (count >= MAX_ACTIVE_ASSOCIATED_PERSONS) throw new ApiError(409, 'This account has reached the 100 associated-person profile limit.');
    const now = new Date().toISOString();
    created = {
      _id: `ap_${randomUUID()}`,
      ...copy(req.body),
      birthDetails: normalizeBirthDetails(req.body.birthDetails || {}),
      owner: String(ownerId),
      version: 1,
      isDeleted: false,
      deletedAt: null,
      createdBy: String(ownerId),
      updatedBy: String(ownerId),
      createdAt: now,
      updatedAt: now,
    };
    memoryStore.associatedPersons.unshift(created);
    memoryStore.associatedPersonRevisions.unshift(createLocalRevision({ person: created, ownerId, version: 1, action: 'created', actorId: ownerId, at: now }));
    persistLocalStore();
  }
  return res.status(201).json(new ApiResponse(201, publicPerson(created), 'Associated person created.'));
});

export const getMyAssociatedPerson = asyncHandler(async (req, res) => {
  let record;
  if (isMongoConnected()) {
    requireMongoPersonId(req.params.id);
    record = await AssociatedPerson.findOne({ _id: req.params.id, owner: req.user.id, isDeleted: false }).lean();
  } else {
    record = findLocalPerson(req.user.id, req.params.id);
  }
  if (!record) throw new ApiError(404, 'Associated person not found.');
  return res.json(new ApiResponse(200, publicPerson(record)));
});

export const updateMyAssociatedPerson = asyncHandler(async (req, res) => {
  const { version: expectedVersion, ...updates } = req.body;
  const ownerId = req.user.id;
  let updated;
  if (isMongoConnected()) {
    requireMongoPersonId(req.params.id);
    updated = await withMongoTransaction(async (session) => {
      const person = await AssociatedPerson.findOne({ _id: req.params.id, owner: ownerId, isDeleted: false }).session(session);
      if (!person) throw new ApiError(404, 'Associated person not found.');
      if (person.version !== expectedVersion) throw new ApiError(409, 'This profile changed in another session. Reload it before saving.', [], 'ASSOCIATED_PERSON_VERSION_CONFLICT');
      if (updates.birthDetails) {
        person.birthDetails = normalizeBirthDetails({ ...(person.birthDetails?.toObject?.() || person.birthDetails || {}), ...updates.birthDetails });
      }
      for (const key of ['name', 'relationship', 'gender']) if (Object.hasOwn(updates, key)) person[key] = updates[key];
      person.version += 1;
      person.updatedBy = ownerId;
      await person.save({ session });
      await AssociatedPersonRevision.create([{
        person: person._id, owner: ownerId, version: person.version, action: 'updated', actor: ownerId,
        snapshot: revisionSnapshot(person),
      }], { session });
      return person;
    });
  } else {
    const person = findLocalPerson(ownerId, req.params.id);
    if (!person) throw new ApiError(404, 'Associated person not found.');
    if (person.version !== expectedVersion) throw new ApiError(409, 'This profile changed in another session. Reload it before saving.', [], 'ASSOCIATED_PERSON_VERSION_CONFLICT');
    const previous = copy(person);
    try {
      if (updates.birthDetails) person.birthDetails = normalizeBirthDetails({ ...(person.birthDetails || {}), ...copy(updates.birthDetails) });
      for (const key of ['name', 'relationship', 'gender']) if (Object.hasOwn(updates, key)) person[key] = updates[key];
      person.version += 1;
      person.updatedBy = String(ownerId);
      person.updatedAt = new Date().toISOString();
      memoryStore.associatedPersonRevisions.unshift(createLocalRevision({ person, ownerId, version: person.version, action: 'updated', actorId: ownerId, at: person.updatedAt }));
      persistLocalStore();
      updated = person;
    } catch (error) {
      Object.assign(person, previous);
      throw error;
    }
  }
  return res.json(new ApiResponse(200, publicPerson(updated), 'Associated person updated.'));
});

export const deleteMyAssociatedPerson = asyncHandler(async (req, res) => {
  const ownerId = req.user.id;
  let deleted;
  if (isMongoConnected()) {
    requireMongoPersonId(req.params.id);
    deleted = await withMongoTransaction(async (session) => {
      const person = await AssociatedPerson.findOne({ _id: req.params.id, owner: ownerId, isDeleted: false }).session(session);
      if (!person) throw new ApiError(404, 'Associated person not found.');
      const now = new Date();
      person.isDeleted = true;
      person.deletedAt = now;
      person.updatedBy = ownerId;
      person.version += 1;
      await person.save({ session });
      await AssociatedPersonRevision.create([{
        person: person._id, owner: ownerId, version: person.version, action: 'deleted', actor: ownerId,
        snapshot: revisionSnapshot(person),
      }], { session });
      return { _id: String(person._id), version: person.version, deletedAt: now.toISOString() };
    });
  } else {
    const person = findLocalPerson(ownerId, req.params.id);
    if (!person) throw new ApiError(404, 'Associated person not found.');
    const previous = copy(person);
    const now = new Date().toISOString();
    try {
      person.isDeleted = true;
      person.deletedAt = now;
      person.updatedAt = now;
      person.updatedBy = String(ownerId);
      person.version += 1;
      memoryStore.associatedPersonRevisions.unshift(createLocalRevision({ person, ownerId, version: person.version, action: 'deleted', actorId: ownerId, at: now }));
      persistLocalStore();
      deleted = { _id: String(person._id), version: person.version, deletedAt: now };
    } catch (error) {
      Object.assign(person, previous);
      throw error;
    }
  }
  return res.json(new ApiResponse(200, deleted, 'Associated person archived.'));
});

export const getMyAssociatedPersonHistory = asyncHandler(async (req, res) => {
  let person;
  if (isMongoConnected()) {
    requireMongoPersonId(req.params.id);
    person = await AssociatedPerson.findOne({ _id: req.params.id, owner: req.user.id }).select('_id').lean();
    if (!person) throw new ApiError(404, 'Associated person not found.');
    const revisions = await AssociatedPersonRevision.find({ person: req.params.id, owner: req.user.id }).sort({ version: -1 }).limit(100).lean();
    return res.json(new ApiResponse(200, revisions.map((revision) => ({
      id: String(revision._id), version: revision.version, action: revision.action, snapshot: revision.snapshot, createdAt: revision.createdAt,
    }))));
  }
  person = findLocalPerson(req.user.id, req.params.id, { includeDeleted: true });
  if (!person) throw new ApiError(404, 'Associated person not found.');
  const revisions = memoryStore.associatedPersonRevisions
    .filter((revision) => String(revision.person) === String(req.params.id) && String(revision.owner) === String(req.user.id))
    .sort((left, right) => Number(right.version) - Number(left.version))
    .slice(0, 100)
    .map((revision) => ({
      id: String(revision._id), version: revision.version, action: revision.action, snapshot: revision.snapshot, createdAt: revision.createdAt,
    }));
  return res.json(new ApiResponse(200, revisions));
});

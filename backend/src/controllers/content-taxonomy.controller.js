import { randomUUID } from 'node:crypto';
import { isMongoConnected } from '../config/db.js';
import { Article, Bhajan, ContentTaxonomyNode, Mantra, PujaProcedure, Scripture, Shloka } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';
import { hasContentTaxonomyReferences } from '../services/content-taxonomy-references.service.js';
import {
  findContentTaxonomyNode,
  listContentTaxonomyNodes,
  taxonomyId,
  taxonomyParentId,
  TAXONOMY_LEVELS,
  TAXONOMY_PARENT_LEVEL,
} from '../services/content-taxonomy.service.js';

const normalizeNode = (node) => node?.toObject?.() || { ...node };
const validMongoId = (id) => /^[0-9a-fA-F]{24}$/.test(String(id));
const ASTROLOGY_ROOT_SLUGS = new Set(['astrology', 'astrology-jyotisha', 'astrology-knowledge', 'vedic-astrology', 'jyotish', 'jyotish-knowledge', 'jyotish-shastra', 'jyotisha', 'jyotisha-knowledge', 'jyotisha-shastra']);

const isAstrologyTaxonomyNode = (node, nodes) => {
  if (!node) return false;
  const byId = new Map(nodes.map((candidate) => [taxonomyId(candidate), candidate]));
  const visited = new Set();
  let current = node;
  while (current) {
    const id = taxonomyId(current);
    if (visited.has(id)) return false;
    visited.add(id);
    if (current.level === 'section') return ASTROLOGY_ROOT_SLUGS.has(String(current.slug || '').toLowerCase());
    current = byId.get(taxonomyParentId(current));
  }
  return false;
};

const assertAstrologyNodeScope = (node, nodes) => {
  if (!isAstrologyTaxonomyNode(node, nodes)) throw new ApiError(403, 'This taxonomy node is outside the Astrology workspace.');
};

const assertParent = async (level, parentId) => {
  const expectedParentLevel = TAXONOMY_PARENT_LEVEL[level];
  if (expectedParentLevel === null) {
    if (parentId != null && parentId !== '') throw new ApiError(400, 'A section cannot have a parent.');
    return null;
  }
  if (!parentId) throw new ApiError(400, `A ${level} must be nested under a ${expectedParentLevel}.`);
  const parent = await findContentTaxonomyNode(parentId);
  if (!parent || parent.level !== expectedParentLevel) throw new ApiError(400, `The selected parent must be an existing ${expectedParentLevel}.`);
  if (parent.isActive === false) throw new ApiError(409, 'An active taxonomy node cannot be placed beneath an inactive parent.');
  return String(parentId);
};

const assertSiblingSlugAvailable = async ({ slug, parentId, exceptId = '' }) => {
  const nodes = await listContentTaxonomyNodes();
  const duplicate = nodes.find((node) =>
    node.slug === slug &&
    (taxonomyParentId(node) || '') === (parentId || '') &&
    taxonomyId(node) !== String(exceptId)
  );
  if (duplicate) throw new ApiError(409, 'That slug is already used by a sibling taxonomy node.');
};

const loadNodeOrThrow = async (id) => {
  if (isMongoConnected() && !validMongoId(id)) throw new ApiError(400, 'Invalid taxonomy node ID.');
  const node = await findContentTaxonomyNode(id);
  if (!node) throw new ApiError(404, 'Taxonomy node not found.');
  return node;
};

export const getAdminContentTaxonomy = asyncHandler(async (req, res) => {
  const allNodes = await listContentTaxonomyNodes();
  const nodes = req.taxonomyScope === 'astrology'
    ? allNodes.filter((node) => isAstrologyTaxonomyNode(node, allNodes))
    : allNodes;
  const levelOrder = new Map(TAXONOMY_LEVELS.map((level, index) => [level, index]));
  const sorted = [...nodes].sort((a, b) =>
    (levelOrder.get(a.level) - levelOrder.get(b.level)) ||
    (taxonomyParentId(a) || '').localeCompare(taxonomyParentId(b) || '') ||
    (Number(a.order) - Number(b.order)) ||
    taxonomyId(a).localeCompare(taxonomyId(b))
  );
  return res.json(new ApiResponse(200, sorted.map(normalizeNode)));
});

export const createContentTaxonomyNode = asyncHandler(async (req, res) => {
  const allNodes = await listContentTaxonomyNodes();
  const parentId = await assertParent(req.body.level, req.body.parentId ?? null);
  if (req.taxonomyScope === 'astrology') {
    if (req.body.level === 'section') {
      if (req.body.slug !== 'astrology') throw new ApiError(403, 'Create the Astrology workspace root with the canonical astrology slug.');
      if (allNodes.some((node) => node.level === 'section' && ASTROLOGY_ROOT_SLUGS.has(String(node.slug || '').toLowerCase()))) {
        throw new ApiError(409, 'An Astrology taxonomy root already exists. Add new nodes beneath it.');
      }
    } else {
      assertAstrologyNodeScope(allNodes.find((node) => taxonomyId(node) === parentId), allNodes);
    }
  }
  await assertSiblingSlugAvailable({ slug: req.body.slug, parentId });
  const siblings = allNodes.filter((node) =>
    node.level === req.body.level && (taxonomyParentId(node) || '') === (parentId || '')
  );
  const payload = {
    ...req.body,
    parentId,
    order: req.body.order ?? (siblings.reduce((max, node) => Math.max(max, Number(node.order) || 0), -1) + 1),
  };

  if (isMongoConnected()) {
    try {
      const created = await ContentTaxonomyNode.create(payload);
      return res.status(201).json(new ApiResponse(201, created, 'Taxonomy node created.'));
    } catch (error) {
      if (error?.code === 11000) throw new ApiError(409, 'That slug is already used by a sibling taxonomy node.');
      throw error;
    }
  }

  const created = { _id: `tax_${randomUUID()}`, ...payload, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  memoryStore.contentTaxonomyNodes.push(created);
  persistLocalStore();
  return res.status(201).json(new ApiResponse(201, created, 'Taxonomy node created.'));
});

export const updateContentTaxonomyNode = asyncHandler(async (req, res) => {
  const node = await loadNodeOrThrow(req.params.id);
  const allNodes = await listContentTaxonomyNodes();
  if (req.taxonomyScope === 'astrology') assertAstrologyNodeScope(node, allNodes);
  const updates = { ...req.body };
  if (!Object.keys(updates).length) throw new ApiError(400, 'No taxonomy fields were supplied.');
  const parentId = Object.hasOwn(updates, 'parentId') ? updates.parentId : taxonomyParentId(node);
  const normalizedParentId = await assertParent(node.level, parentId);
  if (req.taxonomyScope === 'astrology') {
    if (normalizedParentId) assertAstrologyNodeScope(allNodes.find((candidate) => taxonomyId(candidate) === normalizedParentId), allNodes);
    if (node.level === 'section' && updates.slug && !ASTROLOGY_ROOT_SLUGS.has(String(updates.slug).toLowerCase())) {
      throw new ApiError(403, 'An Astrology workspace root cannot be moved into another taxonomy branch.');
    }
  }
  if (updates.slug) await assertSiblingSlugAvailable({ slug: updates.slug, parentId: normalizedParentId, exceptId: req.params.id });
  updates.parentId = normalizedParentId;

  if (isMongoConnected()) {
    Object.assign(node, updates);
    try {
      await node.save();
    } catch (error) {
      if (error?.code === 11000) throw new ApiError(409, 'That slug is already used by a sibling taxonomy node.');
      throw error;
    }
    return res.json(new ApiResponse(200, node, 'Taxonomy node updated.'));
  }

  Object.assign(node, updates, { updatedAt: new Date().toISOString() });
  persistLocalStore();
  return res.json(new ApiResponse(200, node, 'Taxonomy node updated.'));
});

export const deleteContentTaxonomyNode = asyncHandler(async (req, res) => {
  const node = await loadNodeOrThrow(req.params.id);
  if (req.taxonomyScope === 'astrology') assertAstrologyNodeScope(node, await listContentTaxonomyNodes());
  const id = taxonomyId(node);
  const children = (await listContentTaxonomyNodes()).some((candidate) => taxonomyParentId(candidate) === id);
  const hasLinkedContent = await hasContentTaxonomyReferences({
    topicId: id,
    useMongo: isMongoConnected(),
    models: [Article, Bhajan, Mantra, PujaProcedure, Scripture, Shloka],
    localCollections: [memoryStore.articles, memoryStore.bhajans, memoryStore.mantras, memoryStore.pujas, memoryStore.scriptures, memoryStore.shlokas],
  });
  if (children || hasLinkedContent) throw new ApiError(409, 'Reassign or remove child nodes and linked content before deleting this taxonomy node.');

  if (isMongoConnected()) await node.deleteOne();
  else {
    const index = memoryStore.contentTaxonomyNodes.findIndex((candidate) => taxonomyId(candidate) === id);
    memoryStore.contentTaxonomyNodes.splice(index, 1);
    persistLocalStore();
  }
  return res.json(new ApiResponse(200, { id }, 'Empty taxonomy node deleted.'));
});

export const reorderContentTaxonomySiblings = asyncHandler(async (req, res) => {
  const { level, orderedIds } = req.body;
  const allNodes = await listContentTaxonomyNodes();
  const parentId = await assertParent(level, req.body.parentId ?? null);
  if (req.taxonomyScope === 'astrology' && parentId) {
    assertAstrologyNodeScope(allNodes.find((node) => taxonomyId(node) === parentId), allNodes);
  }
  if (new Set(orderedIds).size !== orderedIds.length) throw new ApiError(400, 'The reorder list contains duplicate IDs.');
  const siblings = allNodes.filter((node) =>
    node.level === level && (taxonomyParentId(node) || '') === (parentId || '')
      && (req.taxonomyScope !== 'astrology' || isAstrologyTaxonomyNode(node, allNodes))
  );
  const expected = siblings.map(taxonomyId).sort();
  const supplied = [...orderedIds].sort();
  if (expected.length !== supplied.length || expected.some((id, index) => id !== supplied[index])) {
    throw new ApiError(400, 'Reordering must include each current sibling exactly once.');
  }

  if (isMongoConnected()) {
    await ContentTaxonomyNode.bulkWrite(orderedIds.map((id, order) => ({
      updateOne: { filter: { _id: id, level, parentId }, update: { $set: { order } } },
    })));
  } else {
    const byId = new Map(siblings.map((node) => [taxonomyId(node), node]));
    orderedIds.forEach((id, order) => { byId.get(id).order = order; byId.get(id).updatedAt = new Date().toISOString(); });
    persistLocalStore();
  }

  const updated = await listContentTaxonomyNodes();
  return res.json(new ApiResponse(200, updated.filter((node) =>
    node.level === level && (taxonomyParentId(node) || '') === (parentId || '')
      && (req.taxonomyScope !== 'astrology' || isAstrologyTaxonomyNode(node, updated))
  ).sort((a, b) => Number(a.order) - Number(b.order)).map(normalizeNode), 'Taxonomy order updated.'));
});

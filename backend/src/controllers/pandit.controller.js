import { isMongoConnected } from '../config/db.js';
import { PanditProfile } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';

export const getPandits = asyncHandler(async (req, res) => {
  const { type, language, mode, country, stateProvince, city, area, sampradaya, specialization, category, available, q } = req.query;

  let items = isMongoConnected()
    ? await PanditProfile.find({ verificationStatus: 'verified' })
    : memoryStore.pandits.filter((p) => p.verificationStatus === 'verified');
  if (type) {
    items = items.filter((p) => p.practitionerType === type);
  }
  if (language) {
    const langLower = String(language).toLowerCase();
    items = items.filter((p) =>
      p.languagesSpoken?.some((l) => l.toLowerCase().includes(langLower))
    );
  }
  if (mode === 'online') {
    items = items.filter((p) => p.location?.supportsOnline);
  } else if (mode === 'in_person') {
    items = items.filter((p) => p.location?.supportsInPerson);
  }

  const contains = (value, query) => String(value || '').toLocaleLowerCase().includes(String(query || '').trim().toLocaleLowerCase());
  if (country) items = items.filter((p) => contains(p.location?.country, country));
  if (stateProvince) items = items.filter((p) => contains(p.location?.stateProvince, stateProvince));
  if (city) items = items.filter((p) => contains(p.location?.city, city));
  if (area) items = items.filter((p) => contains(p.location?.localArea, area));
  if (sampradaya) items = items.filter((p) => contains(p.sampradaya, String(sampradaya).trim().slice(0, 100)));
  if (available === 'true' || available === '1') items = items.filter((p) => p.acceptingBookings === true);
  if (specialization) items = items.filter((p) => p.specializations?.some((item) => contains(item, specialization)));
  if (category) items = items.filter((p) => (p.servicesOffered || []).some((service) =>
    service.active !== false && (service.category === category || contains(service.name?.en || service.name, category))
  ));
  if (q) {
    const query = String(q).trim().slice(0, 120);
    const localizedValues = (value) => value && typeof value === 'object' ? Object.values(value) : [value];
    items = items.filter((p) => {
      const searchable = [
        p.displayName, p.sampradaya, p.qualification, p.educationalBackground,
        p.traditionalLearning, p.location?.city, p.location?.stateProvince,
        p.location?.localArea, p.location?.country,
        ...(p.languagesSpoken || []), ...(p.specializations || []),
        ...localizedValues(p.title), ...localizedValues(p.bio),
        ...(p.servicesOffered || []).flatMap((service) => localizedValues(service.name)),
      ];
      return searchable.some((value) => contains(value, query));
    });
  }

  return res.json(new ApiResponse(200, items));
});

export const getPanditById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  let item = null;
  if (isMongoConnected() && id.match(/^[0-9a-fA-F]{24}$/)) {
    item = await PanditProfile.findOne({ _id: id, verificationStatus: 'verified' });
  }
  if (!item) {
    item = memoryStore.pandits.find((p) => String(p._id) === String(id));
  }
  if (item?.verificationStatus !== 'verified') item = null;
  if (!item) throw new ApiError(404, 'Practitioner profile not found');
  return res.json(new ApiResponse(200, item));
});

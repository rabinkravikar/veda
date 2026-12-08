import { isMongoConnected } from '../config/db.js';
import { ConsultationConfig, PanditProfile, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { memoryStore } from '../utils/seedData.js';

const categoryFor = (record) => {
  if (record?.category) return record.category;
  const legacy = {
    jyotisha: 'general_jyotisha',
    numerology: 'numerology',
    vastu: 'vastu',
    kundali_matching: 'birth_chart_analysis',
  };
  return legacy[record?.domain] || 'general_jyotisha';
};

export const assertConsultationEligibility = async (record, practitionerId) => {
  if (!practitionerId) throw new ApiError(409, 'A verified eligible specialist must be assigned before scheduling this consultation.');

  let profile;
  let account;
  let settings;
  if (isMongoConnected()) {
    profile = await PanditProfile.findById(practitionerId).select('_id user practitionerType verificationStatus').lean();
    if (profile?.user) account = await User.findById(profile.user).select('_id role').lean();
    settings = await ConsultationConfig.findOne({ configKey: 'default' }).lean();
  } else {
    profile = memoryStore.pandits.find((item) => String(item._id) === String(practitionerId));
    account = profile && memoryStore.users.find((item) => String(item._id) === String(profile.user || profile.userId));
    settings = memoryStore.consultationConfigs.find((item) => item.configKey === 'default');
  }

  const category = categoryFor(record);
  const expectedType = category === 'numerology' ? 'numerologist' : 'astrologer';
  if (!profile || profile.verificationStatus !== 'verified' || profile.practitionerType !== expectedType || !account || account.role !== expectedType) {
    throw new ApiError(409, 'Only an existing verified specialist with the matching account role can handle this consultation category.');
  }
  if (!settings) throw new ApiError(409, 'Consultation eligibility settings must be configured before assigning a case.');
  const categorySettings = settings.categories?.find((item) => item.key === category);
  const eligibleIds = categorySettings?.eligiblePractitioners || [];
  const eligible = eligibleIds.some((id) => String(id?._id || id) === String(profile._id));
  if (!categorySettings?.acceptingRequests || categorySettings.amount === null || categorySettings.amount === undefined ||
      !Number.isFinite(Number(categorySettings.amount)) || !Number.isInteger(Number(categorySettings.durationMinutes)) ||
      Number(categorySettings.durationMinutes) < 1 || !eligible) {
    throw new ApiError(409, 'This verified specialist is not currently eligible for the consultation category.');
  }
  return { profile, category, settings: categorySettings };
};

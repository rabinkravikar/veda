import { DateTime } from 'luxon';
import { isMongoConnected } from '../config/db.js';
import { CalendarEvent } from '../models/index.js';
import { computePanchangaForDate, computePanchangaRange } from '../services/calendar.service.js';
import { DEFAULT_LOCATION, normalizeLocation } from '../services/astronomy.service.js';
import { canAccessContent } from '../services/access.service.js';
import { getPaymentAvailability } from '../services/payment.service.js';
import { calculateVedicNumerology, createAdvancedNumerologyReport } from '../services/numerology.service.js';
import { getNumerologyConfig } from '../services/numerology-config.service.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';

const locationFromQuery = (query = {}) => normalizeLocation({
  city: query.city ?? DEFAULT_LOCATION.city,
  country: query.country ?? DEFAULT_LOCATION.country,
  latitude: query.latitude ?? DEFAULT_LOCATION.latitude,
  longitude: query.longitude ?? DEFAULT_LOCATION.longitude,
  elevationMeters: query.elevationMeters ?? DEFAULT_LOCATION.elevationMeters,
  timeZone: query.timeZone ?? DEFAULT_LOCATION.timeZone,
});

export const getTodayPanchanga = asyncHandler(async (req, res) => {
  let location;
  try {
    location = locationFromQuery(req.query);
  } catch (error) {
    throw new ApiError(400, error.message, [], 'INVALID_LOCATION');
  }
  const date = req.query.date || DateTime.now().setZone(location.timeZone).toISODate();
  return res.json(new ApiResponse(200, computePanchangaForDate(date, location)));
});

export const getPanchangaRange = asyncHandler(async (req, res) => {
  let location;
  try {
    location = locationFromQuery(req.query);
  } catch (error) {
    throw new ApiError(400, error.message, [], 'INVALID_LOCATION');
  }
  try {
    const days = computePanchangaRange(req.query.startDate, req.query.endDate, location, 366);
    return res.json(new ApiResponse(200, {
      range: { startDate: req.query.startDate, endDate: req.query.endDate, count: days.length },
      location,
      days,
    }));
  } catch (error) {
    throw new ApiError(400, error.message, [], 'INVALID_CALENDAR_RANGE');
  }
});

export const getCalendarEvents = asyncHandler(async (req, res) => {
  const { observance, startDate, endDate } = req.query;
  const filterByDate = (items) => items.filter((event) => {
    if (startDate && event.gregorianDate < startDate) return false;
    if (endDate && event.gregorianDate > endDate) return false;
    return !observance || event.specialObservances?.includes(observance);
  });
  let items;
  if (isMongoConnected()) {
    // Keep old source-verified records public, but expose only explicitly published new records.
    const filter = { sourceVerified: true, $or: [{ status: 'published' }, { status: { $exists: false } }] };
    if (startDate || endDate) filter.gregorianDate = {
      ...(startDate ? { $gte: startDate } : {}),
      ...(endDate ? { $lte: endDate } : {}),
    };
    if (observance) filter.specialObservances = observance;
    items = await CalendarEvent.find(filter).sort({ gregorianDate: 1 });
  } else {
    items = filterByDate(memoryStore.calendarEvents.filter((event) => event.sourceVerified === true
      && (event.status === undefined || event.status === 'published')));
  }
  return res.json(new ApiResponse(200, items));
});

export const postCalculateNumerology = asyncHandler(async (req, res) => {
  const config = await getNumerologyConfig();
  if (!config.isVisible) throw new ApiError(404, 'Numerology is currently unavailable.', [], 'FEATURE_UNAVAILABLE');
  const result = calculateVedicNumerology(req.body, config);
  return res.json(new ApiResponse(200, result, 'Vedic numerology calculated'));
});

export const getNumerologyAccess = asyncHandler(async (req, res) => {
  const config = await getNumerologyConfig();
  const advancedEntitled = req.user
    ? await canAccessContent({ accessPolicy: { anyOf: ['premium'] } }, req.user)
    : false;
  return res.json(new ApiResponse(200, {
    basic: { available: config.isVisible, authenticationRequired: false },
    advanced: {
      available: config.isVisible && config.advancedVisible && advancedEntitled,
      featureEnabled: config.advancedVisible,
      entitlement: 'premium',
      authenticationRequired: !req.user,
      paymentProvider: getPaymentAvailability(),
    },
  }));
});

export const postAdvancedNumerology = asyncHandler(async (req, res) => {
  const config = await getNumerologyConfig();
  if (!config.isVisible || !config.advancedVisible) throw new ApiError(404, 'Advanced numerology is currently unavailable.', [], 'FEATURE_UNAVAILABLE');
  const entitled = await canAccessContent({ accessPolicy: { anyOf: ['premium'] } }, req.user);
  if (!entitled) {
    throw new ApiError(
      403,
      'Advanced numerology requires an active, payment-verified membership with the premium access tag. Paid checkout is not configured.',
      [],
      'ENTITLEMENT_REQUIRED'
    );
  }
  const basic = calculateVedicNumerology(req.body, config);
  return res.json(new ApiResponse(200, {
    basic,
    advanced: createAdvancedNumerologyReport(basic),
  }, 'Advanced numerology report calculated'));
});

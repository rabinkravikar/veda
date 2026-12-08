import { isMongoConnected } from '../config/db.js';
import { CalendarEvent } from '../models/index.js';
import { computePanchangaForDate } from '../services/calendar.service.js';
import { calculateVedicNumerology } from '../services/numerology.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';

export const getTodayPanchanga = asyncHandler(async (req, res) => {
  const dateParam = req.query.date || new Date().toISOString().slice(0, 10);
  const panchanga = computePanchangaForDate(dateParam);
  return res.json(new ApiResponse(200, panchanga));
});

export const getCalendarEvents = asyncHandler(async (req, res) => {
  const { observance } = req.query;
  let items = isMongoConnected()
    ? await CalendarEvent.find({}).sort({ gregorianDate: 1 })
    : [...memoryStore.calendarEvents];
  if (items.length === 0) items = [...memoryStore.calendarEvents];

  if (observance) {
    items = items.filter((ev) => ev.specialObservances?.includes(observance));
  }
  return res.json(new ApiResponse(200, items));
});

export const postCalculateNumerology = asyncHandler(async (req, res) => {
  const result = calculateVedicNumerology(req.body);
  return res.json(new ApiResponse(200, result, 'Vedic numerology calculated'));
});

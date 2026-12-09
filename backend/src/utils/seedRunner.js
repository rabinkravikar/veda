import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
import { connectDB, isMongoConnected } from '../config/db.js';
import { CalendarEvent, PanditProfile, Article } from '../models/index.js';
import {
  SEED_CALENDAR_EVENTS,
  SEED_PANDITS,
  SEED_ARTICLES,
} from './seedData.js';

const stripCustomId = ({ _id, user, ...rest }) => rest;

export const seedInitialData = async ({
  CalendarEventModel = CalendarEvent,
  PanditProfileModel = PanditProfile,
  ArticleModel = Article,
} = {}) => {
  for (const item of SEED_CALENDAR_EVENTS) {
    await CalendarEventModel.findOneAndUpdate(
      { gregorianDate: item.gregorianDate },
      { $setOnInsert: stripCustomId(item) },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }
  for (const item of SEED_PANDITS) {
    await PanditProfileModel.findOneAndUpdate(
      { displayName: item.displayName },
      { $setOnInsert: stripCustomId(item) },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }
  for (const item of SEED_ARTICLES) {
    await ArticleModel.findOneAndUpdate(
      { slug: item.slug },
      { $setOnInsert: stripCustomId(item) },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }
};

const runSeed = async () => {
  await connectDB();
  if (!isMongoConnected()) {
    console.log(
      '[Seed] MONGODB_URI is not set or unreachable. Local SQLite remains enabled; this command did not seed MongoDB.'
    );
    process.exit(0);
  }

  await seedInitialData();

  console.log('[Seed] Calendar and draft article data saved to MongoDB. Canonical Scripture and sacred-text content is managed only through reviewed CMS records.');
  await mongoose.disconnect();
};

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  runSeed().catch((err) => {
    console.error('[Seed] Error:', err);
    process.exit(1);
  });
}

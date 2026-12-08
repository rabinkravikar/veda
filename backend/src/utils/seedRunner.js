import mongoose from 'mongoose';
import { connectDB, isMongoConnected } from '../config/db.js';
import { CalendarEvent, PanditProfile, Article } from '../models/index.js';
import {
  SEED_CALENDAR_EVENTS,
  SEED_PANDITS,
  SEED_ARTICLES,
} from './seedData.js';

const stripCustomId = ({ _id, user, ...rest }) => rest;

const runSeed = async () => {
  await connectDB();
  if (!isMongoConnected()) {
    console.log(
      '[Seed] MONGODB_URI is not set or unreachable. Local SQLite remains enabled; this command did not seed MongoDB.'
    );
    process.exit(0);
  }

  for (const item of SEED_CALENDAR_EVENTS) {
    await CalendarEvent.findOneAndUpdate(
      { gregorianDate: item.gregorianDate },
      stripCustomId(item),
      { upsert: true, new: true }
    );
  }
  for (const item of SEED_PANDITS) {
    await PanditProfile.findOneAndUpdate(
      { displayName: item.displayName },
      stripCustomId(item),
      { upsert: true, new: true }
    );
  }
  for (const item of SEED_ARTICLES) {
    await Article.findOneAndUpdate({ slug: item.slug }, stripCustomId(item), {
      upsert: true,
      new: true,
    });
  }

  console.log('[Seed] Calendar and draft article data saved to MongoDB. Canonical Scripture and sacred-text content is managed only through reviewed CMS records.');
  await mongoose.disconnect();
};

runSeed().catch((err) => {
  console.error('[Seed] Error:', err);
  process.exit(1);
});

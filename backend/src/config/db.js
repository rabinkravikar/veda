import mongoose from 'mongoose';
import { env } from './env.js';
import { initializeLocalStore } from '../utils/localStore.js';
import { ActivityEvent } from '../models/ActivityEvent.model.js';
import { GuestSession } from '../models/GuestSession.model.js';
import { JyotishaReport } from '../models/JyotishaReport.model.js';
import { JyotishaReportAssignment } from '../models/JyotishaReportAssignment.model.js';
import { JyotishaReportDownload } from '../models/JyotishaReportDownload.model.js';
import { JyotishaReportTemplate } from '../models/JyotishaReportTemplate.model.js';

let dbState = {
  connected: false,
  mode: 'in-memory-fallback',
  lastError: null,
};

export const getDbStatus = () => ({
  ...dbState,
  readyState: mongoose.connection.readyState,
});

export const connectDB = async ({ mongodbUri = env.mongodbUri, serverSelectionTimeoutMS = 6000 } = {}) => {
  if (!mongodbUri || mongodbUri.trim() === '') {
    const databasePath = initializeLocalStore();
    dbState = {
      connected: false,
      mode: 'local-sqlite',
      lastError: null,
    };
    console.log(`[DB] No MONGODB_URI configured. Local SQLite persistence enabled at ${databasePath}.`);
    return dbState;
  }

  try {
    await mongoose.connect(mongodbUri, { serverSelectionTimeoutMS });
    await Promise.all([
      GuestSession.createIndexes(),
      JyotishaReport.createIndexes(),
      ActivityEvent.createIndexes(),
      JyotishaReportTemplate.createIndexes(),
      JyotishaReportAssignment.createIndexes(),
      JyotishaReportDownload.createIndexes(),
    ]);
    dbState = {
      connected: true,
      mode: 'mongodb-atlas',
      lastError: null,
    };
    console.log(`[DB] Connected to MongoDB: ${mongoose.connection.host}`);
    return dbState;
  } catch (error) {
    dbState = {
      connected: false,
      mode: 'mongodb-unavailable',
      lastError: 'Configured MongoDB connection failed.',
    };
    console.error('[DB] Configured MongoDB is unavailable; refusing to start with a separate local SQLite data store.');
    throw new Error('Configured MongoDB is unavailable; startup is blocked to prevent split data stores.');
  }
};

export const isMongoConnected = () =>
  dbState.connected && mongoose.connection.readyState === 1;

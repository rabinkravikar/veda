import mongoose from 'mongoose';
import { env } from './env.js';

let dbState = {
  connected: false,
  mode: 'in-memory-fallback',
  lastError: null,
};

export const getDbStatus = () => ({
  ...dbState,
  readyState: mongoose.connection.readyState,
});

export const connectDB = async () => {
  if (!env.mongodbUri || env.mongodbUri.trim() === '') {
    dbState = {
      connected: false,
      mode: 'in-memory-seed',
      lastError: null,
    };
    console.log(
      '[DB] No MONGODB_URI configured. Running in curated Shastric Seed Mode (ready for MongoDB Atlas URI in .env).'
    );
    return dbState;
  }

  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 6000,
    });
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
      mode: 'in-memory-seed',
      lastError: error.message,
    };
    console.warn(
      `[DB] MongoDB connection failed (${error.message}). Falling back cleanly to Shastric Seed Mode.`
    );
    return dbState;
  }
};

export const isMongoConnected = () =>
  dbState.connected && mongoose.connection.readyState === 1;

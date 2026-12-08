import mongoose from 'mongoose';
import { env } from './env.js';
import { initializeLocalStore } from '../utils/localStore.js';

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
    const databasePath = initializeLocalStore();
    dbState = {
      connected: false,
      mode: 'local-sqlite',
      lastError: error.message,
    };
    console.warn(
      `[DB] MongoDB connection failed (${error.message}). Falling back to local SQLite at ${databasePath}.`
    );
    return dbState;
  }
};

export const isMongoConnected = () =>
  dbState.connected && mongoose.connection.readyState === 1;

import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const configuredJwtSecret = process.env.JWT_SECRET || '';
const legacyDevelopmentJwtSecret = 'veda_dharma_sacred_jwt_secret_dev_key_2026';
const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS || 0);
if (!Number.isInteger(trustProxyHops) || trustProxyHops < 0) {
  throw new Error('TRUST_PROXY_HOPS must be a non-negative integer; use 0 unless the trusted proxy topology is known.');
}
if (
  nodeEnv !== 'test' &&
  (configuredJwtSecret.length < 32 || configuredJwtSecret === legacyDevelopmentJwtSecret)
) {
  throw new Error('Set a unique JWT_SECRET with at least 32 characters before starting Veda Dharma.');
}

export const env = {
  port: Number(process.env.PORT) || 5050,
  nodeEnv,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  publicSiteUrl: process.env.PUBLIC_SITE_URL || '',
  mongodbUri: process.env.MONGODB_URI || '',
  jwtSecret: configuredJwtSecret || 'veda_dharma_test_only_secret_not_for_runtime',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  trustProxyHops,
  localDatabasePath: process.env.VEDA_LOCAL_DB_PATH || '',
  geoNamesUsername: (process.env.GEONAMES_USERNAME || '').trim(),
  paymentProvider: process.env.PAYMENT_PROVIDER || 'disabled',
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
  },
};

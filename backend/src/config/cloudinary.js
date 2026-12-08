import { v2 as cloudinary } from 'cloudinary';
import { env } from './env.js';
import { ApiError } from '../utils/ApiError.js';

const isConfigured = Boolean(
  env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret
);

if (isConfigured) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
}

export const uploadMediaAsset = async (fileSource, folder = 'veda-dharma') => {
  if (!isConfigured) {
    throw new ApiError(503, 'Media uploads are unavailable until secure storage is configured. No file was uploaded.', [], 'MEDIA_NOT_CONFIGURED');
  }
  const result = await cloudinary.uploader.upload(fileSource, { folder });
  return {
    url: result.secure_url,
    publicId: result.public_id,
    provider: 'cloudinary',
  };
};

export default cloudinary;

import { v2 as cloudinary } from 'cloudinary';
import { env } from './env.js';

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
    return {
      url: fileSource,
      publicId: `local-${Date.now()}`,
      provider: 'placeholder',
    };
  }
  const result = await cloudinary.uploader.upload(fileSource, { folder });
  return {
    url: result.secure_url,
    publicId: result.public_id,
    provider: 'cloudinary',
  };
};

export default cloudinary;

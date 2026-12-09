import fs from 'node:fs';
import { pipeline } from 'node:stream';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getAuthorizedLocalMediaAsset, uploadLocalMediaAsset, verifyLocalMediaAssetDigest } from '../services/local-media.service.js';

export const uploadAdminLocalMedia = asyncHandler(async (req, res) => {
  const result = await uploadLocalMediaAsset({
    request: req,
    user: req.user,
    recordType: String(req.params.recordType || ''),
    recordId: String(req.params.recordId || ''),
  });
  res.locals.auditAsset = {
    assetId: result.assetId,
    targetRecordType: String(req.params.recordType || ''),
    targetRecordId: String(req.params.recordId || ''),
    targetField: result.field,
  };
  const { field: _field, ...response } = result;
  return res.status(201).json(new ApiResponse(201, response, 'Private media stored locally. Save the returned media reference on this record; it is not readable until attached.'));
});

export const readLocalMedia = asyncHandler(async (req, res) => {
  const asset = await getAuthorizedLocalMediaAsset(String(req.params.assetId || ''), req.user || null);
  if (!asset) throw new ApiError(404, 'Media asset not found.');

  let handle;
  try {
    const noFollow = fs.constants.O_NOFOLLOW || 0;
    handle = await fs.promises.open(asset.blobPath, fs.constants.O_RDONLY | noFollow);
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size !== asset.metadata.size || !(await verifyLocalMediaAssetDigest(handle, asset.metadata))) {
      throw new Error('Media asset integrity verification failed.');
    }
  } catch {
    try { await handle?.close(); } catch { /* no open handle */ }
    throw new ApiError(404, 'Media asset not found.');
  }

  res.status(200);
  res.set({
    'Content-Type': asset.metadata.contentType,
    'Content-Length': String(asset.metadata.size),
    'Content-Disposition': asset.metadata.contentType === 'application/pdf' ? 'attachment' : 'inline',
    'Cache-Control': 'private, no-store, no-cache, max-age=0, must-revalidate',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-site',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Accept-Ranges': 'none',
  });
  const stream = handle.createReadStream({ autoClose: true });
  await new Promise((resolve, reject) => pipeline(stream, res, (error) => error ? reject(error) : resolve()));
});

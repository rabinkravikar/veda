import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { importBhagavadGitaSanskritDraft } from '../services/scripture-import.service.js';

export const importBhagavadGitaSanskrit = asyncHandler(async (req, res) => {
  const result = await importBhagavadGitaSanskritDraft(req.user.id);
  const alreadyImported = result.result === 'already_imported';
  return res.status(alreadyImported ? 200 : 201).json(new ApiResponse(alreadyImported ? 200 : 201, result, alreadyImported
    ? 'The pinned Sanskrit draft package was already imported; no records were changed.'
    : 'The pinned Sanskrit-only package was imported as private, unpublished drafts.'));
});

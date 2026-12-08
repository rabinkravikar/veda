import { isMongoConnected } from '../config/db.js';
import { User, Notification } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';

export const updateProfile = asyncHandler(async (req, res) => {
  const updates = req.body;

  if (isMongoConnected()) {
    const updated = await User.findByIdAndUpdate(
      req.user.id,
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!updated) throw new ApiError(404, 'User not found');
    return res.json(new ApiResponse(200, updated, 'Profile updated successfully'));
  }

  const idx = memoryStore.users.findIndex((u) => String(u._id) === String(req.user.id));
  if (idx === -1) throw new ApiError(404, 'User not found');
  memoryStore.users[idx] = {
    ...memoryStore.users[idx],
    ...updates,
    birthDetails: {
      ...(memoryStore.users[idx].birthDetails || {}),
      ...(updates.birthDetails || {}),
    },
  };
  const { passwordHash: _ph, ...clean } = memoryStore.users[idx];
  return res.json(new ApiResponse(200, clean, 'Profile updated successfully'));
});

export const toggleBookmark = asyncHandler(async (req, res) => {
  const { type, slug } = req.body;
  const allowedTypes = ['scriptures', 'mantras', 'articles'];
  if (!allowedTypes.includes(type) || !slug) {
    throw new ApiError(400, 'Valid bookmark type and slug are required');
  }

  if (isMongoConnected()) {
    const user = await User.findById(req.user.id);
    if (!user) throw new ApiError(404, 'User not found');
    const list = user.bookmarks?.[type] || [];
    const exists = list.includes(slug);
    user.bookmarks[type] = exists ? list.filter((s) => s !== slug) : [...list, slug];
    await user.save();
    return res.json(new ApiResponse(200, user.bookmarks, 'Bookmarks updated'));
  }

  const user = memoryStore.users.find((u) => String(u._id) === String(req.user.id));
  if (!user) throw new ApiError(404, 'User not found');
  user.bookmarks = user.bookmarks || { scriptures: [], mantras: [], articles: [] };
  const list = user.bookmarks[type] || [];
  user.bookmarks[type] = list.includes(slug)
    ? list.filter((s) => s !== slug)
    : [...list, slug];

  return res.json(new ApiResponse(200, user.bookmarks, 'Bookmarks updated'));
});

export const getMyNotifications = asyncHandler(async (req, res) => {
  if (isMongoConnected()) {
    const items = await Notification.find({ recipient: req.user.id })
      .sort({ createdAt: -1 })
      .limit(30);
    return res.json(new ApiResponse(200, items));
  }
  const items = memoryStore.notifications.filter(
    (n) => String(n.recipient) === String(req.user.id) || n.recipient === 'u_seeker_1'
  );
  return res.json(new ApiResponse(200, items));
});

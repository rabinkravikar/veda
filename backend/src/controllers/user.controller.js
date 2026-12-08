import { isMongoConnected } from '../config/db.js';
import { User, Notification, Scripture, Shloka, Mantra, Article } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';
import { canAccessContent, canAccessShloka } from '../services/access.service.js';
import { isExplicitlyPublished, isPubliclyPublished, isReviewedScripture, isReviewedShloka } from '../services/publication.service.js';
import { persistLocalStore } from '../utils/localStore.js';

const userById = (id) => memoryStore.users.find((user) => String(user._id) === String(id));
const findAccessibleCourse = async (slug, user) => {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(String(slug)) || String(slug).length > 160) {
    throw new ApiError(400, 'A valid course article slug is required.');
  }
  const article = isMongoConnected()
    ? await Article.findOne({ slug, status: 'published', author: { $exists: true, $ne: null }, reviewedBy: { $exists: true, $ne: null } }).lean()
    : memoryStore.articles.find((item) => item.slug === slug && item.status === 'published' && Boolean(item.author) && Boolean(item.reviewedBy));
  if (!article || article.moduleType !== 'yoga_meditation' || !['course', 'guided_session', 'lesson'].includes(article.knowledgeDetails?.course?.format)) {
    throw new ApiError(404, 'Published course not found.');
  }
  if (!(await canAccessContent(article, user, 'article'))) throw new ApiError(403, 'This course is not included in your current access.');
  return article;
};
const editableProfileFields = new Set(['fullName', 'phone', 'preferredLanguage']);
const editableBirthDetailFields = new Set(['dateOfBirth', 'timeOfBirth', 'placeOfBirth', 'timezone', 'rashi', 'nakshatra', 'gotra']);
const safeProfileFields = new Set([
  '_id', 'id', 'fullName', 'email', 'phone', 'avatarUrl', 'role', 'preferredLanguage',
  'birthDetails', 'bookmarks', 'readingHistory', 'membership', 'isVerified', 'isActive',
  'lastLoginAt', 'createdAt', 'updatedAt',
]);
const sanitizeProfile = (user) => {
  const source = user?.toObject ? user.toObject() : user || {};
  return Object.fromEntries(Object.entries(source).filter(([key]) => safeProfileFields.has(key)));
};
const normalizeBookmarkLists = (bookmarks = {}) => ({
  scriptures: bookmarks.scriptures || [],
  shlokas: bookmarks.shlokas || [],
  mantras: bookmarks.mantras || [],
  articles: bookmarks.articles || [],
});

export const updateProfile = asyncHandler(async (req, res) => {
  const updates = Object.fromEntries(Object.entries(req.body || {}).filter(([key]) => editableProfileFields.has(key)));
  if (req.body?.birthDetails && typeof req.body.birthDetails === 'object') {
    updates.birthDetails = Object.fromEntries(
      Object.entries(req.body.birthDetails).filter(([key]) => editableBirthDetailFields.has(key))
    );
    if (Object.keys(updates.birthDetails).length === 0) delete updates.birthDetails;
  }
  if (!updates || Object.keys(updates).length === 0) throw new ApiError(400, 'Provide at least one profile field to update.');
  if (isMongoConnected()) {
    const mongoUpdates = Object.fromEntries(Object.entries(updates).filter(([key]) => key !== 'birthDetails'));
    for (const [key, value] of Object.entries(updates.birthDetails || {})) mongoUpdates[`birthDetails.${key}`] = value;
    const updated = await User.findByIdAndUpdate(
      req.user.id,
      { $set: mongoUpdates },
      { new: true, runValidators: true }
    );
    if (!updated) throw new ApiError(404, 'User not found');
    return res.json(new ApiResponse(200, sanitizeProfile(updated), 'Profile updated successfully'));
  }

  const idx = memoryStore.users.findIndex((user) => String(user._id) === String(req.user.id));
  if (idx === -1) throw new ApiError(404, 'User not found');
  memoryStore.users[idx] = {
    ...memoryStore.users[idx],
    ...updates,
    birthDetails: {
      ...(memoryStore.users[idx].birthDetails || {}),
      ...(updates.birthDetails || {}),
    },
  };
  persistLocalStore();
  return res.json(new ApiResponse(200, sanitizeProfile(memoryStore.users[idx]), 'Profile updated successfully'));
});

const findBookmarkTarget = async (type, slug) => {
  if (type === 'scriptures') {
    return isMongoConnected()
      ? Scripture.findOne({ slug })
      : memoryStore.scriptures.find((item) => item.slug === slug);
  }
  if (type === 'shlokas') {
    const match = String(slug).match(/^([a-z0-9-]{1,120}):(\d{1,4}):(\d{1,5})$/i);
    if (!match) throw new ApiError(400, 'Verse bookmark must use scripture-slug:chapter:verse format.');
    const [, scriptureSlug, chapter, verse] = match;
    return isMongoConnected()
      ? Shloka.findOne({ scriptureSlug, chapterNumber: Number(chapter), verseNumber: Number(verse) })
      : memoryStore.shlokas.find((item) => item.scriptureSlug === scriptureSlug && Number(item.chapterNumber) === Number(chapter) && Number(item.verseNumber) === Number(verse));
  }
  if (type === 'mantras') {
    return isMongoConnected() ? Mantra.findOne({ slug }) : memoryStore.mantras.find((item) => item.slug === slug);
  }
  if (type === 'articles') {
    return isMongoConnected()
      ? Article.findOne({ slug, status: 'published', author: { $exists: true, $ne: null }, reviewedBy: { $exists: true, $ne: null } })
      : memoryStore.articles.find((item) => item.slug === slug && item.status === 'published' && Boolean(item.author) && Boolean(item.reviewedBy));
  }
  return null;
};

const assertBookmarkTargetAccess = async (type, target, user) => {
  const publiclyPublished = type === 'scriptures'
    ? isReviewedScripture(target)
    : type === 'shlokas' ? isReviewedShloka(target)
    : ['mantras'].includes(type) ? isExplicitlyPublished(target) : isPubliclyPublished(target);
  if (!target || !publiclyPublished) throw new ApiError(404, 'Content not found.');
  const allowed = type === 'shlokas'
    ? await canAccessShloka(target, user)
    : await canAccessContent(target, user, ({ scriptures: 'scripture', mantras: 'mantra', articles: 'article' })[type]);
  if (!allowed) throw new ApiError(403, 'This content is not included in your current access.');
};

export const toggleBookmark = asyncHandler(async (req, res) => {
  const { type, slug } = req.body;
  const allowedTypes = ['scriptures', 'shlokas', 'mantras', 'articles'];
  if (!allowedTypes.includes(type) || typeof slug !== 'string' || !slug.trim() || slug.length > 200) {
    throw new ApiError(400, 'Valid bookmark type and slug are required.');
  }

  if (isMongoConnected()) {
    const user = await User.findById(req.user.id);
    if (!user) throw new ApiError(404, 'User not found');
    user.bookmarks = normalizeBookmarkLists(user.bookmarks?.toObject?.() || user.bookmarks || {});
    const list = user.bookmarks[type];
    const exists = list.includes(slug);
    if (!exists) {
      const target = await findBookmarkTarget(type, slug);
      await assertBookmarkTargetAccess(type, target, req.user);
      user.bookmarks[type] = [...list, slug];
    } else {
      user.bookmarks[type] = list.filter((item) => item !== slug);
    }
    await user.save();
    return res.json(new ApiResponse(200, user.bookmarks, 'Bookmarks updated'));
  }

  const user = userById(req.user.id);
  if (!user) throw new ApiError(404, 'User not found');
  user.bookmarks = normalizeBookmarkLists(user.bookmarks || {});
  const list = user.bookmarks[type];
  const exists = list.includes(slug);
  if (!exists) {
    const target = await findBookmarkTarget(type, slug);
    await assertBookmarkTargetAccess(type, target, req.user);
    user.bookmarks[type] = [...list, slug];
  } else {
    user.bookmarks[type] = list.filter((item) => item !== slug);
  }
  persistLocalStore();
  return res.json(new ApiResponse(200, user.bookmarks, 'Bookmarks updated'));
});

export const getMyBookmarks = asyncHandler(async (req, res) => {
  const user = isMongoConnected()
    ? await User.findById(req.user.id).select('bookmarks')
    : userById(req.user.id);
  if (!user) throw new ApiError(404, 'User not found.');
  const source = normalizeBookmarkLists(user.bookmarks?.toObject?.() || user.bookmarks || {});
  const visible = { scriptures: [], shlokas: [], mantras: [], articles: [] };
  for (const type of Object.keys(visible)) {
    for (const slug of source[type]) {
      const target = await findBookmarkTarget(type, slug);
      try {
        await assertBookmarkTargetAccess(type, target, req.user);
        visible[type].push(slug);
      } catch (error) {
        if (![400, 403, 404].includes(error?.statusCode)) throw error;
        // Keep stale/private references stored, but never expose them as readable bookmarks.
      }
    }
  }
  return res.json(new ApiResponse(200, visible));
});

export const recordReadingHistory = asyncHandler(async (req, res) => {
  const { scriptureSlug, chapterNumber, verseNumber } = req.body;
  if (typeof scriptureSlug !== 'string' || !/^[a-z0-9-]{1,120}$/i.test(scriptureSlug) ||
      !Number.isInteger(chapterNumber) || chapterNumber < 1 || chapterNumber > 10000 ||
      (verseNumber !== undefined && (!Number.isInteger(verseNumber) || verseNumber < 1 || verseNumber > 100000))) {
    throw new ApiError(400, 'A valid scripture slug, positive chapter number, and optional positive verse number are required.');
  }
  const scripture = isMongoConnected()
    ? await Scripture.findOne({ slug: scriptureSlug })
    : memoryStore.scriptures.find((item) => item.slug === scriptureSlug);
  if (!scripture || !isReviewedScripture(scripture)) throw new ApiError(404, 'Scripture not found.');
  if (!(await canAccessContent(scripture, req.user, 'scripture'))) throw new ApiError(403, 'This scripture is not included in your current access.');
  if (!(scripture.chapters || []).some((chapter) => Number(chapter.number) === chapterNumber)) throw new ApiError(404, 'Chapter not found.');
  if (verseNumber) {
    const verse = isMongoConnected()
      ? await Shloka.findOne({ scriptureSlug, chapterNumber, verseNumber })
      : memoryStore.shlokas.find((item) => item.scriptureSlug === scriptureSlug && Number(item.chapterNumber) === chapterNumber && Number(item.verseNumber) === verseNumber);
    if (!verse || !(await canAccessShloka(verse, req.user))) throw new ApiError(404, 'Verse not found.');
  }
  const entry = { scriptureSlug, chapterNumber, ...(verseNumber ? { verseNumber } : {}), visitedAt: new Date().toISOString() };

  if (isMongoConnected()) {
    const user = await User.findById(req.user.id);
    if (!user) throw new ApiError(404, 'User not found');
    const history = user.readingHistory || [];
    const matching = (item) => item.scriptureSlug === scriptureSlug && item.chapterNumber === chapterNumber && Number(item.verseNumber || 0) === Number(verseNumber || 0);
    const remaining = history.filter((item) => !matching(item));
    user.readingHistory = [entry, ...remaining].slice(0, 100);
    await user.save();
    return res.json(new ApiResponse(200, user.readingHistory, 'Reading history updated'));
  }
  const user = userById(req.user.id);
  if (!user) throw new ApiError(404, 'User not found');
  const history = user.readingHistory || [];
  user.readingHistory = [entry, ...history.filter((item) => !(item.scriptureSlug === scriptureSlug && item.chapterNumber === chapterNumber && Number(item.verseNumber || 0) === Number(verseNumber || 0)))].slice(0, 100);
  persistLocalStore();
  return res.json(new ApiResponse(200, user.readingHistory, 'Reading history updated'));
});

export const getMyReadingHistory = asyncHandler(async (req, res) => {
  const visibleHistory = async (history = []) => {
    const visible = [];
    for (const entry of history) {
      const scripture = isMongoConnected()
        ? await Scripture.findOne({ slug: entry.scriptureSlug }).lean()
        : memoryStore.scriptures.find((item) => item.slug === entry.scriptureSlug);
      if (!scripture || !isReviewedScripture(scripture) || !(await canAccessContent(scripture, req.user, 'scripture'))) continue;
      if (!(scripture.chapters || []).some((chapter) => Number(chapter.number) === Number(entry.chapterNumber))) continue;
      if (entry.verseNumber) {
        const verse = isMongoConnected()
          ? await Shloka.findOne({ scriptureSlug: entry.scriptureSlug, chapterNumber: Number(entry.chapterNumber), verseNumber: Number(entry.verseNumber) }).lean()
          : memoryStore.shlokas.find((item) => item.scriptureSlug === entry.scriptureSlug && Number(item.chapterNumber) === Number(entry.chapterNumber) && Number(item.verseNumber) === Number(entry.verseNumber));
        if (!verse || !(await canAccessShloka(verse, req.user))) continue;
      }
      visible.push(entry);
    }
    return visible;
  };
  if (isMongoConnected()) {
    const user = await User.findById(req.user.id).select('readingHistory');
    if (!user) throw new ApiError(404, 'User not found');
    return res.json(new ApiResponse(200, await visibleHistory(user.readingHistory || [])));
  }
  const user = userById(req.user.id);
  if (!user) throw new ApiError(404, 'User not found');
  return res.json(new ApiResponse(200, await visibleHistory(user.readingHistory || [])));
});

export const getMyCourseProgress = asyncHandler(async (req, res) => {
  const article = await findAccessibleCourse(req.params.slug, req.user);
  const user = isMongoConnected()
    ? await User.findById(req.user.id).select('courseProgress')
    : userById(req.user.id);
  if (!user) throw new ApiError(404, 'User not found.');
  const record = (user.courseProgress || []).find((entry) => entry.courseSlug === article.slug);
  return res.json(new ApiResponse(200, record || { courseSlug: article.slug, completedLessons: [], updatedAt: null }));
});

export const updateMyCourseProgress = asyncHandler(async (req, res) => {
  const article = await findAccessibleCourse(req.params.slug, req.user);
  const validLessons = new Set((article.knowledgeDetails?.course?.lessons || []).map((lesson) => String(lesson.id)));
  const completedLessons = [...new Set(req.body.completedLessons)];
  if (completedLessons.some((lessonId) => !validLessons.has(lessonId))) {
    throw new ApiError(400, 'Progress can only include lesson IDs from this published course.');
  }
  const now = new Date().toISOString();
  const user = isMongoConnected() ? await User.findById(req.user.id) : userById(req.user.id);
  if (!user) throw new ApiError(404, 'User not found.');
  const progress = [...(user.courseProgress || [])].map((record) => record.toObject?.() || record);
  const existingIndex = progress.findIndex((record) => record.courseSlug === article.slug);
  const record = { courseSlug: article.slug, completedLessons, updatedAt: now };
  if (existingIndex >= 0) progress[existingIndex] = record;
  else progress.unshift(record);
  user.courseProgress = progress.slice(0, 100);
  if (isMongoConnected()) await user.save();
  else persistLocalStore();
  return res.json(new ApiResponse(200, record, 'Course progress saved to your account.'));
});

export const getMyNotifications = asyncHandler(async (req, res) => {
  if (isMongoConnected()) {
    const items = await Notification.find({ recipient: req.user.id }).sort({ createdAt: -1 }).limit(30);
    return res.json(new ApiResponse(200, items));
  }
  const items = memoryStore.notifications
    .filter((notification) => String(notification.recipient) === String(req.user.id))
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .slice(0, 30);
  return res.json(new ApiResponse(200, items));
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  if (isMongoConnected()) {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user.id },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    );
    if (!notification) throw new ApiError(404, 'Notification not found.');
    return res.json(new ApiResponse(200, notification, 'Notification marked as read.'));
  }
  const notification = memoryStore.notifications.find((item) => String(item._id) === String(req.params.id) && String(item.recipient) === String(req.user.id));
  if (!notification) throw new ApiError(404, 'Notification not found.');
  notification.isRead = true;
  notification.readAt = new Date().toISOString();
  persistLocalStore();
  return res.json(new ApiResponse(200, notification, 'Notification marked as read.'));
});

import { isMongoConnected } from '../config/db.js';
import { Article, User } from '../models/index.js';
import { articlePublicationGaps } from './provenance.service.js';
import { ensureArticleRevisionBaseline, recordArticleRevision } from './article-revision.service.js';
import { memoryStore } from '../utils/seedData.js';
import { persistLocalStore } from '../utils/localStore.js';

const SYSTEM_ACTOR = { id: 'system:scheduled-publication', role: 'system' };
const MAX_BATCH_SIZE = 100;
let activeRun = null;

const idOf = (value) => {
  if (value && typeof value === 'object' && value._id != null) return String(value._id);
  return value == null ? '' : String(value);
};

export const getScheduledPublicationBlockReasons = (article, { authorExists = true } = {}) => {
  const reasons = [];
  if (!article.reviewedBy || !article.approvedBy) reasons.push('the recorded editorial approval is missing');
  if (!article.author || !authorExists) reasons.push('a linked author account is missing');
  reasons.push(...articlePublicationGaps(article));
  return [...new Set(reasons)];
};

const authorAccountExists = async (article) => {
  const authorId = idOf(article.author);
  if (!authorId) return false;
  if (isMongoConnected()) return Boolean(await User.exists({ _id: authorId }));
  return memoryStore.users.some((user) => String(user._id) === authorId);
};

const blockScheduledArticle = async (article, reason, now) => {
  const message = `Publication paused: ${reason.join('; ')}.`.slice(0, 1000);
  if (article.scheduleBlockedReason === message) return;
  if (isMongoConnected()) {
    await Article.updateOne(
      { _id: article._id, status: 'scheduled', scheduledPublishAt: { $lte: now } },
      { $set: { scheduleBlockedReason: message } },
    );
    return;
  }
  const current = memoryStore.articles.find((item) => String(item._id) === String(article._id));
  if (!current || current.status !== 'scheduled') return;
  current.scheduleBlockedReason = message;
  current.updatedAt = now.toISOString();
  persistLocalStore();
};

const clearScheduledFields = (article) => {
  if (isMongoConnected()) return;
  delete article.scheduledPublishAt;
  delete article.scheduledBy;
  delete article.scheduleBlockedReason;
};

const publishDueInMemory = async (now, limit) => {
  const due = memoryStore.articles
    .filter((article) => article.status === 'scheduled' && Number.isFinite(Date.parse(article.scheduledPublishAt || '')) && Date.parse(article.scheduledPublishAt) <= now.getTime())
    .sort((left, right) => Date.parse(left.scheduledPublishAt) - Date.parse(right.scheduledPublishAt))
    .slice(0, limit);
  const result = { checked: 0, published: 0, blocked: 0, skipped: 0 };

  for (const article of due) {
    result.checked += 1;
    try {
      const authorExists = await authorAccountExists(article);
      const reasons = getScheduledPublicationBlockReasons(article, { authorExists });
      if (reasons.length) {
        await blockScheduledArticle(article, reasons, now);
        result.blocked += 1;
        continue;
      }

      await ensureArticleRevisionBaseline(article, SYSTEM_ACTOR);
      const previous = structuredClone(article);
      article.status = 'published';
      article.publishedBy = article.scheduledBy || article.approvedBy;
      article.publishedAt = now.toISOString();
      if (article.newsLane && !article.publicationDate) article.publicationDate = now.toISOString().slice(0, 10);
      clearScheduledFields(article);
      article.updatedAt = now.toISOString();
      try {
        await recordArticleRevision({ article, actor: SYSTEM_ACTOR, action: 'scheduled_published' });
      } catch (error) {
        Object.assign(article, previous);
        persistLocalStore();
        throw error;
      }
      result.published += 1;
    } catch (error) {
      result.skipped += 1;
      console.error('[Veda Dharma] Scheduled article publication failed:', error);
    }
  }
  return result;
};

const mongoScheduleFilter = (article, now) => ({
  _id: article._id,
  status: 'scheduled',
  scheduledPublishAt: { $lte: now },
  ...(article.updatedAt ? { updatedAt: article.updatedAt } : {}),
});

const publishDueInMongo = async (now, limit) => {
  const due = await Article.find({ status: 'scheduled', scheduledPublishAt: { $lte: now } })
    .sort({ scheduledPublishAt: 1, _id: 1 })
    .limit(limit)
    .lean();
  const result = { checked: 0, published: 0, blocked: 0, skipped: 0 };

  for (const article of due) {
    result.checked += 1;
    try {
      const authorExists = await authorAccountExists(article);
      const reasons = getScheduledPublicationBlockReasons(article, { authorExists });
      if (reasons.length) {
        await blockScheduledArticle(article, reasons, now);
        result.blocked += 1;
        continue;
      }

      await ensureArticleRevisionBaseline(article, SYSTEM_ACTOR);
      const publishedBy = article.scheduledBy || article.approvedBy;
      const $set = {
        status: 'published',
        publishedBy,
        publishedAt: now,
      };
      if (article.newsLane && !article.publicationDate) $set.publicationDate = now.toISOString().slice(0, 10);
      const published = await Article.findOneAndUpdate(
        mongoScheduleFilter(article, now),
        { $set, $unset: { scheduledPublishAt: 1, scheduledBy: 1, scheduleBlockedReason: 1 } },
        { new: true, runValidators: true },
      );
      if (!published) {
        result.skipped += 1;
        continue;
      }
      await recordArticleRevision({ article: published, actor: SYSTEM_ACTOR, action: 'scheduled_published' });
      result.published += 1;
    } catch (error) {
      result.skipped += 1;
      console.error('[Veda Dharma] Scheduled article publication failed:', error);
    }
  }
  return result;
};

const runDuePublication = async ({ now = new Date(), limit = MAX_BATCH_SIZE } = {}) => {
  const runAt = new Date(now);
  if (!Number.isFinite(runAt.getTime())) throw new TypeError('A valid publication check time is required.');
  const boundedLimit = Math.max(1, Math.min(MAX_BATCH_SIZE, Number.isInteger(limit) ? limit : MAX_BATCH_SIZE));
  return isMongoConnected() ? publishDueInMongo(runAt, boundedLimit) : publishDueInMemory(runAt, boundedLimit);
};

export const publishDueScheduledArticles = (options = {}) => {
  if (activeRun) return activeRun;
  activeRun = runDuePublication(options).finally(() => { activeRun = null; });
  return activeRun;
};

export const startScheduledArticlePublisher = ({ intervalMs = 30_000, logger = console } = {}) => {
  let stopped = false;
  let timer;
  const run = async () => {
    if (stopped) return;
    try {
      const result = await publishDueScheduledArticles();
      if (result.published || result.blocked || result.skipped) {
        logger.info?.(`[Veda Dharma] Scheduled publishing checked ${result.checked}: ${result.published} published, ${result.blocked} blocked, ${result.skipped} skipped.`);
      }
    } catch (error) {
      logger.error?.('[Veda Dharma] Scheduled publishing worker failed:', error);
    } finally {
      if (!stopped) {
        timer = setTimeout(run, intervalMs);
        timer.unref?.();
      }
    }
  };
  void run();
  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
  };
};

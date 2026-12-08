import { isMongoConnected } from '../config/db.js';
import { ROLES } from '../config/roles.js';
import {
  ActivityEvent,
  Article,
  Booking,
  Consultation,
  Mantra,
  Membership,
  Payment,
  PujaProcedure,
  Scripture,
  Shloka,
  User,
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';
import { ACTIVITY_RETENTION_DAYS } from '../services/activity-log.service.js';

const unavailable = (reason) => ({ value: null, unavailable: true, reason });
const countBy = (items, field) => items.reduce((result, item) => {
  const key = String(item?.[field] || 'unknown');
  result[key] = (result[key] || 0) + 1;
  return result;
}, {});

const addCurrency = (result, currency, amount) => {
  const code = String(currency || 'unknown').toUpperCase();
  const numeric = Number(amount);
  if (!Number.isFinite(numeric)) return;
  result[code] = Number(((result[code] || 0) + numeric).toFixed(2));
};

const aggregateAnonymousContent = (users) => {
  const readingHistory = {};
  const bookmarks = {};
  for (const user of users) {
    for (const item of user?.readingHistory || []) {
      const key = item?.scriptureSlug ? `scripture:${item.scriptureSlug}` : null;
      if (key) readingHistory[key] = (readingHistory[key] || 0) + 1;
    }
    for (const type of ['scriptures', 'shlokas', 'mantras', 'articles']) {
      for (const id of user?.bookmarks?.[type] || []) {
        const key = `${type}:${id}`;
        bookmarks[key] = (bookmarks[key] || 0) + 1;
      }
    }
  }
  const top = (counts) => Object.entries(counts)
    .map(([contentKey, count]) => ({ contentKey, count }))
    .sort((a, b) => b.count - a.count || a.contentKey.localeCompare(b.contentKey))
    .slice(0, 10);
  return {
    readingHistoryEvents: Object.values(readingHistory).reduce((sum, value) => sum + value, 0),
    bookmarkEvents: Object.values(bookmarks).reduce((sum, value) => sum + value, 0),
    popularReadingContent: top(readingHistory),
    popularBookmarkedContent: top(bookmarks),
    privacy: 'Anonymous aggregate counts only; no user identifiers are returned.',
  };
};

const summarize = ({ users, memberships, bookings, consultations, payments, content, activityLogs, activityStats }) => {
  const succeeded = payments.filter((payment) => payment?.status === 'succeeded');
  const refunded = payments.filter((payment) => payment?.status === 'refunded');
  const revenueByCurrency = {};
  const bookingRevenueByCurrency = {};
  const consultationRevenueByCurrency = {};
  const refundsByCurrency = {};
  succeeded.forEach((payment) => addCurrency(revenueByCurrency, payment.currency, payment.amount));
  succeeded.filter((payment) => payment?.referenceType === 'Booking').forEach((payment) => addCurrency(bookingRevenueByCurrency, payment.currency, payment.amount));
  succeeded.filter((payment) => payment?.referenceType === 'Consultation').forEach((payment) => addCurrency(consultationRevenueByCurrency, payment.currency, payment.amount));
  refunded.forEach((payment) => addCurrency(refundsByCurrency, payment.currency, payment.amount));

  return {
    generatedAt: new Date().toISOString(),
    users: {
      total: users.length,
      byRole: countBy(users, 'role'),
      verified: users.filter((user) => user?.isVerified === true).length,
      active: users.filter((user) => user?.isActive !== false).length,
      freePaidBreakdown: unavailable('No reliable user-level free/paid entitlement snapshot is stored for analytics.'),
      sanghaMembers: unavailable('No separate Sangha member ledger or verified membership classification is stored.'),
    },
    memberships: {
      total: memberships.length,
      byStatus: countBy(memberships, 'status'),
      byPlan: countBy(memberships, 'planSlug'),
      paymentStatus: countBy(memberships, 'paymentStatus'),
    },
    bookings: {
      total: bookings.length,
      byStatus: countBy(bookings, 'status'),
      byPaymentStatus: countBy(bookings, 'paymentStatus'),
    },
    consultations: {
      total: consultations.length,
      byStatus: countBy(consultations, 'status'),
      paidVerified: payments.filter((payment) => payment?.referenceType === 'Consultation' && payment?.status === 'succeeded').length,
    },
    content: {
      totalStored: content.total,
      byType: content.byType,
      publishedArticles: content.publishedArticles,
      anonymousEngagement: aggregateAnonymousContent(users),
    },
    revenue: {
      verifiedSucceededPayments: succeeded.length,
      byCurrency: revenueByCurrency,
      bookingByCurrency: bookingRevenueByCurrency,
      consultationByCurrency: consultationRevenueByCurrency,
      note: 'Only Payment records with status=succeeded are included. Display prices, membership payment flags, and unpaid requests are excluded.',
    },
    paymentFailures: payments.filter((payment) => payment?.status === 'failed').length,
    subscriptionRevenue: unavailable('Payment records support Booking and Consultation references only; no verified membership payment link is stored.'),
    refunds: refunded.length
      ? { verifiedRefundedPayments: refunded.length, byCurrency: refundsByCurrency }
      : unavailable('No Payment records with status=refunded are stored.'),
    contentPurchases: unavailable('No content-purchase ledger or entitlement payment reference is stored/configured.'),
    popularSearches: unavailable('Search queries are not collected or stored.'),
    renewalTracking: unavailable('Membership renewal history/events are not stored; current membership fields do not prove renewals.'),
    activity: activityStats || (activityLogs.length
      ? { storedEvents: activityLogs.length, byType: countBy(activityLogs, 'type') }
      : unavailable('No activity log records are stored.')),
  };
};

const loadAnalyticsRecords = async () => {
  if (!isMongoConnected()) {
    return {
      users: memoryStore.users || [],
      memberships: memoryStore.memberships || [],
      bookings: memoryStore.bookings || [],
      consultations: memoryStore.consultations || [],
      payments: memoryStore.paymentRecords || [],
      content: {
        total: (memoryStore.articles || []).length + (memoryStore.scriptures || []).length + (memoryStore.shlokas || []).length + (memoryStore.mantras || []).length + (memoryStore.pujas || []).length,
        byType: {
          articles: (memoryStore.articles || []).length,
          scriptures: (memoryStore.scriptures || []).length,
          shlokas: (memoryStore.shlokas || []).length,
          mantras: (memoryStore.mantras || []).length,
          pujas: (memoryStore.pujas || []).length,
        },
        publishedArticles: (memoryStore.articles || []).filter((article) => article.status === 'published').length,
      },
      activityLogs: memoryStore.activityLogs || [],
    };
  }

  const activityCutoff = new Date(Date.now() - ACTIVITY_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  const [users, memberships, bookings, consultations, payments, articleCount, publishedArticles, scriptureCount, shlokaCount, mantraCount, pujaCount, activityByType] = await Promise.all([
    User.find({}).select('role isVerified isActive readingHistory bookmarks').lean(),
    Membership.find({}).select('status planSlug paymentStatus').lean(),
    Booking.find({}).select('status paymentStatus').lean(),
    Consultation.find({}).select('status').lean(),
    Payment.find({}).select('status amount currency referenceType').lean(),
    Article.countDocuments({}),
    Article.countDocuments({ status: 'published' }),
    Scripture.countDocuments({}),
    Shloka.countDocuments({}),
    Mantra.countDocuments({}),
    PujaProcedure.countDocuments({}),
    ActivityEvent.aggregate([
      { $match: { createdAt: { $gte: activityCutoff } } },
      { $group: { _id: '$type', count: { $sum: 1 } } },
    ]),
  ]);
  const activityStats = {
    storedEvents: activityByType.reduce((sum, group) => sum + group.count, 0),
    byType: Object.fromEntries(activityByType.map((group) => [group._id, group.count])),
  };
  return {
    users,
    memberships,
    bookings,
    consultations,
    payments,
    content: {
      total: articleCount + scriptureCount + shlokaCount + mantraCount + pujaCount,
      byType: { articles: articleCount, scriptures: scriptureCount, shlokas: shlokaCount, mantras: mantraCount, pujas: pujaCount },
      publishedArticles,
    },
    activityLogs: [],
    activityStats,
  };
};

const csvCell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
const toCsv = (analytics) => {
  const rows = [['section', 'metric', 'value', 'currency', 'reason']];
  const add = (section, metric, value, currency = '', reason = '') => rows.push([section, metric, value, currency, reason]);
  add('users', 'total', analytics.users.total);
  add('users', 'activeAccounts', analytics.users.active);
  add('users', 'verified', analytics.users.verified);
  Object.entries(analytics.users.byRole).forEach(([role, count]) => add('users', 'byRole', count, role));
  if (analytics.users.freePaidBreakdown?.unavailable) add('users', 'freePaidBreakdownUnavailable', '', '', analytics.users.freePaidBreakdown.reason);
  if (analytics.users.sanghaMembers?.unavailable) add('users', 'sanghaMembersUnavailable', '', '', analytics.users.sanghaMembers.reason);
  add('memberships', 'total', analytics.memberships.total);
  Object.entries(analytics.memberships.byStatus).forEach(([status, count]) => add('memberships', 'byStatus', count, status));
  add('bookings', 'total', analytics.bookings.total);
  Object.entries(analytics.bookings.byStatus).forEach(([status, count]) => add('bookings', 'byStatus', count, status));
  add('consultations', 'total', analytics.consultations.total);
  add('payments', 'failed', analytics.paymentFailures);
  add('content', 'totalStored', analytics.content.totalStored);
  Object.entries(analytics.content.byType).forEach(([type, count]) => add('content', 'byType', count, type));
  analytics.content.anonymousEngagement.popularReadingContent.forEach((item) => add('popularContent', 'readingHistory', item.count, item.contentKey));
  analytics.content.anonymousEngagement.popularBookmarkedContent.forEach((item) => add('popularContent', 'bookmarks', item.count, item.contentKey));
  Object.entries(analytics.revenue.byCurrency).forEach(([currency, amount]) => add('revenue', 'verifiedSucceededPaymentsAmount', amount, currency));
  Object.entries(analytics.revenue.bookingByCurrency).forEach(([currency, amount]) => add('bookingRevenue', 'verifiedSucceededPaymentsAmount', amount, currency));
  Object.entries(analytics.revenue.consultationByCurrency).forEach(([currency, amount]) => add('consultationRevenue', 'verifiedSucceededPaymentsAmount', amount, currency));
  const unavailableSections = ['subscriptionRevenue', 'refunds', 'contentPurchases', 'popularSearches', 'renewalTracking'];
  unavailableSections.forEach((section) => {
    const item = analytics[section];
    if (item?.unavailable) add(section, 'unavailable', '', '', item.reason);
  });
  if (analytics.activity?.unavailable) {
    add('activity', 'unavailable', '', '', analytics.activity.reason);
  } else {
    add('activity', 'storedEvents', analytics.activity.storedEvents);
    Object.entries(analytics.activity.byType).forEach(([type, count]) => add('activity', 'byType', count, type));
  }
  return `${rows.map((row) => row.map(csvCell).join(',')).join('\n')}\n`;
};

const assertMasterAdmin = (req) => {
  if (req.user?.role !== ROLES.SUPER_ADMIN) throw new ApiError(403, 'Master Admin access is required.', [], 'FORBIDDEN');
};

export const getAdminAnalytics = asyncHandler(async (req, res) => {
  assertMasterAdmin(req);
  const records = await loadAnalyticsRecords();
  return res.json(new ApiResponse(200, summarize(records)));
});

export const downloadAdminAnalyticsCsv = asyncHandler(async (req, res) => {
  assertMasterAdmin(req);
  const records = await loadAnalyticsRecords();
  const csv = toCsv(summarize(records));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="veda-dharma-admin-analytics.csv"');
  return res.status(200).send(csv);
});

export { aggregateAnonymousContent, loadAnalyticsRecords, summarize, toCsv };

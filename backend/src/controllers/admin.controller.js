import { isMongoConnected, getDbStatus } from '../config/db.js';
import { User, PanditProfile, Booking, Consultation, Article } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { memoryStore } from '../utils/seedData.js';

export const getAdminOverview = asyncHandler(async (_req, res) => {
  if (isMongoConnected()) {
    const [usersCount, pandits, bookings, consultations, articlesCount] = await Promise.all([
      User.countDocuments(),
      PanditProfile.find({}),
      Booking.find({}).sort({ createdAt: -1 }).limit(10),
      Consultation.find({}).sort({ createdAt: -1 }).limit(10),
      Article.countDocuments(),
    ]);

    return res.json(
      new ApiResponse(200, {
        metrics: {
          totalUsers: usersCount || memoryStore.users.length,
          totalPractitioners: pandits.length || memoryStore.pandits.length,
          pendingVerifications: pandits.filter((p) => p.verificationStatus === 'pending').length,
          totalBookings: bookings.length || memoryStore.bookings.length,
          totalConsultations: consultations.length || memoryStore.consultations.length,
          totalArticles: articlesCount || memoryStore.articles.length,
        },
        dbStatus: getDbStatus(),
        practitioners: pandits.length ? pandits : memoryStore.pandits,
        recentBookings: bookings.length ? bookings : memoryStore.bookings,
        recentConsultations: consultations.length ? consultations : memoryStore.consultations,
        users: memoryStore.users.map(({ passwordHash: _p, ...u }) => u),
      })
    );
  }

  return res.json(
    new ApiResponse(200, {
      metrics: {
        totalUsers: memoryStore.users.length,
        totalPractitioners: memoryStore.pandits.length,
        pendingVerifications: memoryStore.pandits.filter(
          (p) => p.verificationStatus === 'pending'
        ).length,
        totalBookings: memoryStore.bookings.length,
        totalConsultations: memoryStore.consultations.length,
        totalArticles: memoryStore.articles.length,
      },
      dbStatus: getDbStatus(),
      practitioners: memoryStore.pandits,
      recentBookings: memoryStore.bookings,
      recentConsultations: memoryStore.consultations,
      users: memoryStore.users.map(({ passwordHash: _p, ...u }) => u),
    })
  );
});

export const verifyPractitioner = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { verificationStatus } = req.body;
  if (!['verified', 'rejected', 'pending'].includes(verificationStatus)) {
    throw new ApiError(400, 'Invalid verification status');
  }

  const memItem = memoryStore.pandits.find((p) => String(p._id) === String(id));
  if (memItem) {
    memItem.verificationStatus = verificationStatus;
    return res.json(new ApiResponse(200, memItem, `Practitioner marked ${verificationStatus}`));
  }

  if (isMongoConnected()) {
    const updated = await PanditProfile.findByIdAndUpdate(
      id,
      { verificationStatus },
      { new: true }
    );
    if (updated) {
      return res.json(new ApiResponse(200, updated, `Practitioner marked ${verificationStatus}`));
    }
  }

  throw new ApiError(404, 'Practitioner not found');
});

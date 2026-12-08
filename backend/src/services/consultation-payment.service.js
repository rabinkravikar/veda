import { isMongoConnected } from '../config/db.js';
import { Payment } from '../models/index.js';
import { memoryStore } from '../utils/seedData.js';

export const includeVerifiedConsultationPayment = async (consultations = []) => {
  if (!consultations.length) return [];
  const ids = consultations.map((item) => String(item?._id || '')).filter(Boolean);
  let verifiedIds = new Set();

  if (isMongoConnected()) {
    const payments = await Payment.find({
      referenceType: 'Consultation',
      referenceId: { $in: ids },
      status: 'succeeded',
    }).select('referenceId').lean();
    verifiedIds = new Set(payments.map((payment) => String(payment.referenceId)));
  } else {
    verifiedIds = new Set(memoryStore.paymentRecords
      .filter((payment) => payment.referenceType === 'Consultation' && payment.status === 'succeeded')
      .map((payment) => String(payment.referenceId)));
  }

  return consultations.map((consultation) => {
    const plain = consultation?.toObject ? consultation.toObject() : { ...consultation };
    return { ...plain, paymentVerified: verifiedIds.has(String(consultation?._id || '')) };
  });
};

import { randomUUID } from 'node:crypto';

const initializePendingRightsReviewFor = (snapshot, collections, migrationActor) => {
  const migratedAt = new Date().toISOString();
  for (const collection of collections) {
    if (!Array.isArray(snapshot[collection])) continue;
    for (const item of snapshot[collection]) {
      if (!item || typeof item !== 'object' || item.rightsReview) continue;
      item.rightsReview = {
        status: 'pending',
        reviewerId: '',
        reviewedAt: null,
        sourceEdition: '',
        licenseBasis: '',
        reviewNote: '',
        contentFingerprint: '',
        history: [{
          eventId: randomUUID(),
          eventType: 'created',
          status: 'pending',
          actorId: migrationActor,
          at: migratedAt,
          sourceEdition: '',
          licenseBasis: '',
          note: 'Rights review workflow initialized; no human approval was inferred.',
          previousStatus: '',
          previousFingerprint: '',
          contentFingerprint: '',
        }],
      };
    }
  }
};

export const initializePendingRightsReview = (snapshot) => {
  initializePendingRightsReviewFor(snapshot, ['scriptures', 'shlokas', 'mantras', 'pujas'], 'system:migration-v12');
};

export const initializePendingBhajanRightsReview = (snapshot) => {
  initializePendingRightsReviewFor(snapshot, ['bhajans'], 'system:migration-v19');
};

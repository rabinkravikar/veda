import { randomUUID } from 'node:crypto';

export const initializePendingRightsReview = (snapshot) => {
  const migratedAt = new Date().toISOString();
  for (const collection of ['scriptures', 'shlokas', 'mantras', 'pujas']) {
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
          actorId: 'system:migration-v12',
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

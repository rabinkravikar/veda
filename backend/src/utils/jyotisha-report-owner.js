export const hasExclusiveJyotishaReportOwner = (record) =>
  Boolean(record?.user) !== Boolean(record?.guestSession);

export const matchesJyotishaReportOwner = (record, ownerType, ownerId) => {
  if (!hasExclusiveJyotishaReportOwner(record)) return false;
  const ownerField = ownerType === 'guest' ? 'guestSession' : 'user';
  return String(record?.[ownerField] || '') === String(ownerId || '');
};

export const jyotishaReportOwnerMongoFilter = (ownerType, ownerId) => {
  const ownerField = ownerType === 'guest' ? 'guestSession' : 'user';
  const otherOwnerField = ownerType === 'guest' ? 'user' : 'guestSession';
  return { [ownerField]: ownerId, [otherOwnerField]: null };
};

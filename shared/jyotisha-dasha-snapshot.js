const DASHA_LORDS = new Set(['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury']);

export const canonicalDashaTimestampMs = (value) => {
  if (typeof value !== 'string') return null;
  const milliseconds = Date.parse(value);
  if (!Number.isFinite(milliseconds) || new Date(milliseconds).toISOString() !== value) return null;
  return milliseconds;
};

const canonicalPeriod = (period) => {
  if (!period || typeof period !== 'object' || !DASHA_LORDS.has(period.lord)) return null;
  const startMs = canonicalDashaTimestampMs(period.start);
  const endMs = canonicalDashaTimestampMs(period.end);
  if (startMs === null || endMs === null || endMs <= startMs) return null;
  return { startMs, endMs };
};

const contains = (period, instantMs) => instantMs >= period.startMs && instantMs < period.endMs;

/**
 * Checks provenance and internal time-range consistency only. A passing result is
 * not ephemeris certification, a claim of astronomical accuracy, or prediction eligibility.
 */
export const inspectVimshottariDashaSnapshot = (dasha, now = new Date()) => {
  const asOfMs = canonicalDashaTimestampMs(dasha?.asOf);
  const asOf = asOfMs === null ? null : dasha.asOf;
  if (!dasha || typeof dasha !== 'object') return { status: 'unavailable', reason: 'not_returned', asOf: null };
  if (!dasha.current || typeof dasha.current !== 'object') {
    if (['stale', 'unverifiable'].includes(dasha.currentSnapshotStatus)) {
      return { status: dasha.currentSnapshotStatus, reason: dasha.currentSnapshotReason || null, asOf };
    }
    return { status: 'unavailable', reason: 'current_stack_not_returned', asOf };
  }
  if (asOfMs === null) {
    return { status: 'unverifiable', reason: typeof dasha.asOf === 'string' ? 'invalid_timestamp' : 'timestamp_unavailable', asOf: null };
  }
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    return { status: 'unverifiable', reason: 'invalid_reference_time', asOf };
  }
  if (asOfMs > now.getTime()) return { status: 'unverifiable', reason: 'future_timestamp', asOf };

  const stack = [
    canonicalPeriod(dasha.current.mahadasha),
    canonicalPeriod(dasha.current.antardasha),
    canonicalPeriod(dasha.current.pratyantardasha),
  ];
  if (stack.some((period) => !period)) return { status: 'unverifiable', reason: 'invalid_periods', asOf };
  const [maha, antar, pratyantar] = stack;
  if (antar.startMs < maha.startMs || antar.endMs > maha.endMs
    || pratyantar.startMs < antar.startMs || pratyantar.endMs > antar.endMs) {
    return { status: 'unverifiable', reason: 'invalid_period_nesting', asOf };
  }
  if (stack.some((period) => !contains(period, asOfMs))) {
    return { status: 'unverifiable', reason: 'timestamp_outside_periods', asOf };
  }
  if (stack.some((period) => !contains(period, now.getTime()))) {
    return { status: 'stale', reason: 'periods_do_not_contain_reference_time', asOf };
  }
  return { status: 'valid', reason: null, asOf };
};

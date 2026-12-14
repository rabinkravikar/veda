import { VIMSHOTTARI_CYCLE_YEARS, VIMSHOTTARI_YEARS } from './vimshottari-dasha.js';

const DASHA_LORDS = new Set(['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury']);
const DASHA_YEAR_DAYS = 365.2425;
const DASHA_YEAR_MS = DASHA_YEAR_DAYS * 86400000;
const DURATION_ROUNDING_TOLERANCE_MS = 2;
const LOCAL_CONVENTION_PREFIX = `Vimshottari ${VIMSHOTTARI_CYCLE_YEARS}-year cycle; year = ${DASHA_YEAR_DAYS} days;`;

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
  return { lord: period.lord, startMs, endMs };
};

const contains = (period, instantMs) => instantMs >= period.startMs && instantMs < period.endMs;
const durationMatches = (period, expectedMs) => Math.abs((period.endMs - period.startMs) - expectedMs) <= DURATION_ROUNDING_TOLERANCE_MS;

const hasConsistentLocalDurations = ([maha, antar, pratyantar]) =>
  durationMatches(maha, VIMSHOTTARI_YEARS[maha.lord] * DASHA_YEAR_MS)
  && durationMatches(antar, VIMSHOTTARI_YEARS[maha.lord] * VIMSHOTTARI_YEARS[antar.lord] / VIMSHOTTARI_CYCLE_YEARS * DASHA_YEAR_MS)
  && durationMatches(pratyantar, (antar.endMs - antar.startMs) * VIMSHOTTARI_YEARS[pratyantar.lord] / VIMSHOTTARI_CYCLE_YEARS);

const timelinePeriodAt = (periods, asOfMs) => {
  if (!Array.isArray(periods) || !periods.length) return null;
  const projected = periods.map(canonicalPeriod);
  if (projected.some((period) => !period)) return null;
  const matches = projected.flatMap((period, index) => contains(period, asOfMs) ? [{ source: periods[index], period }] : []);
  return matches.length === 1 ? matches[0] : null;
};

const containsPeriod = (outer, inner) => outer.startMs <= inner.startMs && inner.endMs <= outer.endMs;

const timelineStackAt = (timeline, asOfMs) => {
  if (!timeline || typeof timeline !== 'object' || Array.isArray(timeline)
    || canonicalDashaTimestampMs(timeline.birthInstant) === null
    || timeline.horizonAgeYears !== 120
    || timeline.ageBasis !== 'elapsed_mean_solar_years_from_exact_birth_instant'
    || !Array.isArray(timeline.periods) || timeline.periods.length < 9 || timeline.periods.length > 10) return null;
  const maha = timelinePeriodAt(timeline.periods, asOfMs);
  const antar = timelinePeriodAt(maha?.source.antardashas, asOfMs);
  const pratyantar = timelinePeriodAt(antar?.source.pratyantardashas, asOfMs);
  if (!maha || !antar || !pratyantar
    || !containsPeriod(maha.period, antar.period)
    || !containsPeriod(antar.period, pratyantar.period)) return null;
  return [maha.period, antar.period, pratyantar.period];
};

/**
 * Checks provenance and internal time-range consistency only. For the identified local
 * convention it also checks deterministic period durations. A passing result is not
 * ephemeris certification, a claim of astronomical accuracy, or prediction eligibility.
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
  if (typeof dasha.calculationConvention === 'string'
    && dasha.calculationConvention.startsWith(LOCAL_CONVENTION_PREFIX)
    && !hasConsistentLocalDurations(stack)) {
    return { status: 'unverifiable', reason: 'invalid_period_durations', asOf };
  }
  if (stack.some((period) => !contains(period, asOfMs))) {
    return { status: 'unverifiable', reason: 'timestamp_outside_periods', asOf };
  }
  if (stack.some((period) => !contains(period, now.getTime()))) {
    return { status: 'stale', reason: 'periods_do_not_contain_reference_time', asOf };
  }
  if (Object.hasOwn(dasha, 'ageIndexedTimeline') && Object.hasOwn(dasha, 'calculationConvention')) {
    if (typeof dasha.calculationConvention !== 'string' || !dasha.calculationConvention.trim()) {
      return { status: 'unverifiable', reason: 'invalid_calculation_convention', asOf };
    }
    const timelineStack = timelineStackAt(dasha.ageIndexedTimeline, asOfMs);
    if (!timelineStack) return { status: 'unverifiable', reason: 'invalid_timeline_at_as_of', asOf };
    if (timelineStack.some((period, index) => period.lord !== stack[index].lord
      || period.startMs !== stack[index].startMs || period.endMs !== stack[index].endMs)) {
      return { status: 'unverifiable', reason: 'current_schedule_mismatch', asOf };
    }
  }
  return { status: 'valid', reason: null, asOf };
};

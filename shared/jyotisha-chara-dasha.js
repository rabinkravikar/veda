export const PARASHARI_CHARA_DASHA_RULE_VERSION = 'bphs-ch46-sign-order-v1';

const SIGN_COUNT = 12;
const OUTPUT_KEYS = Object.freeze([
  'system',
  'ruleVersion',
  'status',
  'scope',
  'lagnaSignIndex',
  'ninthHouseSignIndex',
  'ninthHousePadaNumber',
  'direction',
  'signIndexes',
]);

const isSignIndex = (value) => Number.isInteger(value) && value >= 0 && value < SIGN_COUNT;
const sameArray = (left, right) => Array.isArray(left)
  && left.length === right.length
  && left.every((value, index) => value === right[index]);

/**
 * BPHS Chapter 46 verses 155–156 and 167: start at Lagna and sequence the
 * twelve signs forward or in reverse according to the odd/even three-sign
 * pada group of the 9th-house sign (groups begin at Aries).
 *
 * This deliberately returns sign order only. Period-year rules, dates,
 * period results, and predictions are outside this calculation.
 */
export const calculateParashariCharaDashaSignOrder = (lagnaSignIndex) => {
  if (!isSignIndex(lagnaSignIndex)) return null;

  const ninthHouseSignIndex = (lagnaSignIndex + 8) % SIGN_COUNT;
  const ninthHousePadaNumber = Math.floor(ninthHouseSignIndex / 3) + 1;
  const direction = ninthHousePadaNumber % 2 === 1 ? 'forward' : 'reverse';
  const step = direction === 'forward' ? 1 : -1;
  const signIndexes = Array.from({ length: SIGN_COUNT }, (_, index) => (
    (lagnaSignIndex + step * index + SIGN_COUNT * 2) % SIGN_COUNT
  ));

  return {
    system: 'BPHS_CHARA_DASHA',
    ruleVersion: PARASHARI_CHARA_DASHA_RULE_VERSION,
    status: 'available',
    scope: 'sign_order_only',
    lagnaSignIndex,
    ninthHouseSignIndex,
    ninthHousePadaNumber,
    direction,
    signIndexes,
  };
};

/** Validate the exact versioned payload and optionally bind it to a returned D1 Lagna. */
export const validateParashariCharaDashaSignOrder = (source, expectedLagnaSignIndex) => {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return null;
  const keys = Object.keys(source).sort();
  const expectedKeys = [...OUTPUT_KEYS].sort();
  if (keys.length !== expectedKeys.length || keys.some((key, index) => key !== expectedKeys[index])) return null;
  if (source.system !== 'BPHS_CHARA_DASHA'
    || source.ruleVersion !== PARASHARI_CHARA_DASHA_RULE_VERSION
    || source.status !== 'available'
    || source.scope !== 'sign_order_only') return null;
  if (expectedLagnaSignIndex !== undefined
    && (!isSignIndex(expectedLagnaSignIndex) || expectedLagnaSignIndex !== source.lagnaSignIndex)) return null;

  const expected = calculateParashariCharaDashaSignOrder(source.lagnaSignIndex);
  if (!expected
    || source.ninthHouseSignIndex !== expected.ninthHouseSignIndex
    || source.ninthHousePadaNumber !== expected.ninthHousePadaNumber
    || source.direction !== expected.direction
    || !sameArray(source.signIndexes, expected.signIndexes)) return null;

  return expected;
};

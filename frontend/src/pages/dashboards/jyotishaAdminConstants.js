export const PDF_FIELD_GROUPS = [
  { title: 'Birth details and report identity', keys: ['birthName', 'birthGender', 'birthDateAd', 'birthDateBs', 'birthTime', 'birthCountry', 'birthPlace', 'latitude', 'longitude', 'timezone', 'calculationMethod', 'ayanamsha', 'reportDate', 'reportId'] },
  { title: 'Lagna and Moon', keys: ['lagna', 'moonSign', 'moonNakshatra'] },
  { title: 'Divisional charts', keys: ['chartD1', 'chartD2', 'chartD3', 'chartD4', 'chartD7', 'chartD9', 'chartD10', 'chartD12', 'chartD16', 'chartD20', 'chartD24', 'chartD27', 'chartD30', 'chartD40', 'chartD45', 'chartD60'] },
  { title: 'Returned planetary fields', keys: ['planetaryLongitude', 'planetarySign', 'planetaryDegree', 'planetaryHouse', 'planetaryNakshatra', 'planetaryPada', 'planetaryMotionDirection', 'planetaryDailyMotion', 'planetaryDignity', 'planetaryCombustion'] },
  { title: 'Other implemented data', keys: ['charaKarakas', 'vimshottariDasha', 'charaDashaSequence', 'ashtottariDasha', 'ashtakavarga', 'currentTransits', 'transitNatalSameSign', 'introductoryInterpretation'] },
];

export const VIEW_FIELD_GROUPS = PDF_FIELD_GROUPS.map((group) => ({
  ...group,
  keys: group.keys.filter((key) => !['reportDate', 'reportId', 'transitNatalSameSign'].includes(key)),
}));

export const LANGUAGE_OPTIONS = [
  { value: 'en', label: 'English' },
  { value: 'ne', label: 'नेपाली' },
  { value: 'en_ne', label: 'English + नेपाली' },
];

export const FIELD_LABELS = {
  ...Object.fromEntries(PDF_FIELD_GROUPS.flatMap((group) => group.keys.map((key) => [key, key]))),
  birthGender: 'Optional gender · user-provided metadata only (off by default)',
  planetaryDignity: 'Limited BPHS sign / degree category · numeric facts only',
  planetaryCombustion: 'Combustion · BPHS Chapter 92, verse 2 · numeric Sun-relative status only',
  charaKarakas: 'Jaimini Chara Karakas · numeric roles, signs, degrees, and available houses; optional BPHS dignity category when selected',
  charaDashaSequence: 'BPHS Chara Dasha · 12-sign order only; no period years, dates, or predictions',
  ashtottariDasha: 'Ashtottari Dasha · numeric facts only; no dates or interpretations',
  transitNatalSameSign: 'Transit / natal same-sign facts (requires D1 and current-transit access)',
};

export const toLocalDateTimeInput = (value) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
    : '';
};

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const astrologyPage = new URL('../src/pages/AstrologyPage.jsx', import.meta.url);

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
};

const extractHandler = (source, startMarker, endMarker, name) => {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.notEqual(start, -1, `expected to find ${name} in AstrologyPage`);
  assert.notEqual(end, -1, `expected to find the end of ${name} in AstrologyPage`);
  return source.slice(start, end).trim();
};

const compileHandler = (source, name, bindings) => {
  const factory = new Function(...Object.keys(bindings), `${source}\nreturn ${name};`);
  return factory(...Object.values(bindings));
};

const set = (state, key) => (value) => {
  state[key] = typeof value === 'function' ? value(state[key]) : value;
};

const setList = (state) => (value) => {
  state.savedKundalis = typeof value === 'function' ? value(state.savedKundalis) : value;
};

const calculateSource = (source) => extractHandler(
  source,
  '  const calculate = async (event) => {',
  '\n\n  const saveKundali =',
  'calculate',
);

const compileCalculate = (source, state, chartSelectionGenerationRef, calculateJyotisha, birth) => compileHandler(
  calculateSource(source),
  'calculate',
  {
    chartSelectionGenerationRef,
    contentService: { calculateJyotisha },
    birth,
    layout: 'north_indian',
    setLoading: set(state, 'loading'),
    setOpeningSavedKundaliId: set(state, 'openingSavedKundaliId'),
    setError: set(state, 'error'),
    setSaveMessage: set(state, 'saveMessage'),
    setSavedChartId: set(state, 'savedChartId'),
    setSavedReport: set(state, 'savedReport'),
    setResult: set(state, 'result'),
    setCalculationInput: set(state, 'calculationInput'),
  },
);

test('a late save for the previous calculation does not replace the newer selected calculation', async () => {
  const source = await readFile(astrologyPage, 'utf8');
  const saveSource = extractHandler(source, '  const saveKundali = async () => {', '\n\n  const handleChartLayoutChange =', 'saveKundali');
  const saveResponse = deferred();
  const calculationResponse = deferred();
  const state = {
    savedChartId: '', savedReport: null, savedKundalis: [], saveMessage: '', savingChart: false,
    calculationInput: null, result: null, loading: false, openingSavedKundaliId: '', error: '',
  };
  const chartSelectionGenerationRef = { current: 0 };
  const ownerGenerationRef = { current: 0 };
  const saveRequestRef = { current: 0 };
  const save = compileHandler(saveSource, 'saveKundali', {
    chartSelectionGenerationRef,
    ownerGenerationRef,
    saveRequestRef,
    calculationInput: { name: 'Previous chart' },
    d1: { division: 'D1' },
    setSavingChart: set(state, 'savingChart'),
    setSaveMessage: set(state, 'saveMessage'),
    user: { _id: 'account-a' },
    userId: 'account-a',
    authService: { createMyJyotishaReport: async () => saveResponse.promise },
    birth: { gender: '' },
    layout: 'north_indian',
    setSavedChartId: set(state, 'savedChartId'),
    setSavedReport: set(state, 'savedReport'),
    setSavedKundalis: setList(state),
    getStoredGuestSession: () => null,
    localStorage: { setItem() {} },
    GUEST_SESSION_STORAGE_KEY: 'guest-session',
    setGuestSession: set(state, 'guestSession'),
    refreshGuestActivity: async () => [],
  });
  const calculate = compileCalculate(
    source,
    state,
    chartSelectionGenerationRef,
    async () => calculationResponse.promise,
    { name: 'New calculation', latitude: '27.7', longitude: '85.3', elevationMeters: '1400' },
  );

  const oldSave = save();
  const newCalculation = calculate({ preventDefault() {} });
  calculationResponse.resolve({ data: { marker: 'new-calculation' } });
  await newCalculation;
  saveResponse.resolve({ data: { _id: 'saved-previous-chart', title: 'Previous chart' } });
  await oldSave;

  assert.equal(state.result.marker, 'new-calculation');
  assert.equal(state.savedReport, null, 'the late save must not select an older report over the new calculation');
  assert.equal(state.savedChartId, '');
  assert.deepEqual(state.savedKundalis.map((item) => item._id), ['saved-previous-chart'], 'the saved item remains represented in the owner list');
});

test('a late open for an earlier report does not replace the most recently selected report', async () => {
  const source = await readFile(astrologyPage, 'utf8');
  const openSource = extractHandler(source, '  const openSavedKundali = async (id) => {', '\n\n  useEffect(() => {\n    if (!requestedReportId)', 'openSavedKundali');
  const reportA = deferred();
  const reportB = deferred();
  const chartSelectionGenerationRef = { current: 0 };
  const state = {
    savedKundalis: [{ _id: 'report-a' }, { _id: 'report-b' }],
    savedReport: null, savedChartId: '', saveMessage: '', openingSavedKundaliId: '', loading: false,
    birth: null, countrySearch: '', placeQuery: '', placeSuggestions: [], layout: '',
    calculationInput: null, result: null, reportLanguage: 'en_ne',
  };
  const open = compileHandler(openSource, 'openSavedKundali', {
    chartSelectionGenerationRef,
    setLoading: set(state, 'loading'),
    savedKundalis: state.savedKundalis,
    canViewReport: () => true,
    setSaveMessage: set(state, 'saveMessage'),
    setOpeningSavedKundaliId: set(state, 'openingSavedKundaliId'),
    user: { _id: 'account-a' },
    authService: {
      getMyJyotishaReport: (id) => id === 'report-a' ? reportA.promise : reportB.promise,
    },
    guestSession: null,
    getStoredGuestSession: () => null,
    countries: [],
    setBirth: set(state, 'birth'),
    setCountrySearch: set(state, 'countrySearch'),
    setPlaceQuery: set(state, 'placeQuery'),
    setPlaceSuggestions: set(state, 'placeSuggestions'),
    setLayout: set(state, 'layout'),
    setCalculationInput: set(state, 'calculationInput'),
    setResult: set(state, 'result'),
    settings: null,
    setReportLanguage: set(state, 'reportLanguage'),
    selectAllowedReportLanguage: (current) => current,
    reportLanguages: () => ['en_ne'],
    isAssignedReport: () => false,
    setSavedReport: set(state, 'savedReport'),
    setSavedChartId: set(state, 'savedChartId'),
    userId: 'account-a',
    refreshGuestActivity: async () => [],
  });

  const olderOpen = open('report-a');
  const latestOpen = open('report-b');
  reportB.resolve({ data: {
    _id: 'report-b', title: 'Selected B', input: { name: 'Selected B', birthCountry: 'Nepal', chartLayout: 'south_indian' },
    featureData: { marker: 'selected-b' }, createdAt: '2026-12-14T00:00:02.000Z',
  } });
  await latestOpen;
  reportA.resolve({ data: {
    _id: 'report-a', title: 'Older A', input: { name: 'Older A', birthCountry: 'Nepal', chartLayout: 'north_indian' },
    featureData: { marker: 'older-a' }, createdAt: '2026-12-14T00:00:01.000Z',
  } });
  await olderOpen;

  assert.equal(state.savedReport._id, 'report-b', 'the most recently selected report must remain active');
  assert.equal(state.result.featureData.marker, 'selected-b');
  assert.equal(state.birth.name, 'Selected B');
  assert.equal(state.layout, 'south_indian');
});

test('an older calculation response cannot replace the newest calculation', async () => {
  const source = await readFile(astrologyPage, 'utf8');
  const oldResponse = deferred();
  const newResponse = deferred();
  const state = {
    savedChartId: '', savedReport: null, savedKundalis: [], saveMessage: '',
    calculationInput: null, result: null, loading: false, openingSavedKundaliId: '', error: '',
  };
  let calculationNumber = 0;
  const calculate = compileCalculate(
    source,
    state,
    { current: 0 },
    async () => (++calculationNumber === 1 ? oldResponse.promise : newResponse.promise),
    { name: 'Current input', latitude: '27.7', longitude: '85.3', elevationMeters: '1400' },
  );

  const earlier = calculate({ preventDefault() {} });
  const latest = calculate({ preventDefault() {} });
  newResponse.resolve({ data: { marker: 'latest-calculation' } });
  await latest;
  oldResponse.resolve({ data: { marker: 'earlier-calculation' } });
  await earlier;

  assert.equal(state.result.marker, 'latest-calculation');
  assert.equal(state.calculationInput.name, 'Current input');
  assert.equal(state.loading, false);
});

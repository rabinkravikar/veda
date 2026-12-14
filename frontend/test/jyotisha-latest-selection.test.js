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


const compileIdentityEffect = (source, bindings) => {
  const candidates = [
    { setup: 'const React = { useLayoutEffect: (next) => { callback = next; } };', marker: '  React.useLayoutEffect(() => {\n    let active = true;\n    ownerGenerationRef.current += 1;' },
    { setup: 'const useLayoutEffect = (next) => { callback = next; };', marker: '  useLayoutEffect(() => {\n    let active = true;\n    ownerGenerationRef.current += 1;' },
    { setup: 'const useEffect = (next) => { callback = next; };', marker: '  useEffect(() => {\n    let active = true;\n    ownerGenerationRef.current += 1;' },
  ];
  const candidate = candidates.find(({ marker }) => source.includes(marker));
  assert.ok(candidate, 'expected to find the auth identity effect in AstrologyPage');
  const effectSource = extractHandler(source, candidate.marker, '\n  }, [userId]);', 'auth identity effect');
  const factory = new Function(
    ...Object.keys(bindings),
    `let callback; ${candidate.setup} ${effectSource}\n  }, [userId]); return callback;`,
  );
  return factory(...Object.values(bindings));
};

const compileOpenForIdentityTest = (source, state, chartSelectionGenerationRef, authService) => {
  const openSource = extractHandler(
    source,
    '  const openSavedKundali = async (id) => {',
    '\n\n  useEffect(() => {\n    if (!requestedReportId)',
    'openSavedKundali',
  );
  return compileHandler(openSource, 'openSavedKundali', {
    chartSelectionGenerationRef,
    setLoading: set(state, 'loading'),
    savedKundalis: state.savedKundalis,
    canViewReport: () => true,
    setSaveMessage: set(state, 'saveMessage'),
    setOpeningSavedKundaliId: set(state, 'openingSavedKundaliId'),
    user: { _id: 'account-a' },
    authService,
    guestSession: null,
    getStoredGuestSession: () => ({ guestId: 'guest-original', credential: 'guest-transfer-credential' }),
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
};

test('changing auth identity clears the prior private chart and blocks a pending open without consuming guest-transfer storage', async () => {
  const source = await readFile(astrologyPage, 'utf8');
  const authServiceSource = await readFile(new URL('../src/services/authService.js', import.meta.url), 'utf8');
  const reportResponse = deferred();
  const storedGuestSession = { guestId: 'guest-original', credential: 'guest-transfer-credential' };
  const requestedReportHandled = { current: 'report-a' };
  const state = {
    birth: { name: 'Private account A', dateOfBirth: '1980-01-02' },
    result: { featureData: { privateMarker: 'account-a' } },
    calculationInput: { name: 'Private account A' },
    savedChartId: 'report-a', savedReport: { _id: 'report-a', title: 'Account A report' },
    savedKundalis: [{ _id: 'report-a', title: 'Account A report' }],
    guestSession: null, guestActivity: [{ action: 'private-account-a' }],
    loading: false, loadingSavedKundalis: false, loadingGuestActivity: false, openingSavedKundaliId: '',
    savingChart: true, saveMessage: '', error: 'account-a error',
    layout: 'south_indian', access: { features: { privateMarker: true } }, accessError: 'account-a access error',
    settings: { privateMarker: 'account-a settings' }, settingsLoaded: true, settingsError: 'account-a settings error', loadingAccess: false,
    reportLanguage: 'ne', reportPdfLanguage: 'ne', reportPrintPdfLanguage: 'ne', pdfMessage: 'account-a PDF state',
    reportDownloadState: { 'report-a': 'loading' }, reportPrintState: { 'report-a': 'loading' },
    reportDownloadLanguage: { 'report-a': 'ne' }, reportPrintLanguage: { 'report-a': 'ne' },
    downloadingPdf: true, printingPdf: true,
    placeQuery: 'old private location', placeSuggestions: [{ name: 'old location' }], placeSearchStatus: 'complete',
    placeError: '', resolvingPlaceId: 'old-location', countrySearch: 'old country',
  };
  const chartSelectionGenerationRef = { current: 3 };
  const ownerGenerationRef = { current: 5 };
  const saveRequestRef = { current: 2 };
  const authService = {
    getMyJyotishaReport: async () => reportResponse.promise,
    getMyJyotishaReports: async () => ({ data: [{ _id: 'report-b', title: 'Account B report' }] }),
    getMyGuestJyotishaReports: async () => ({ data: [{ _id: 'guest-report', title: 'Guest report' }] }),
    getMyGuestActivity: async () => ({ data: { items: [] } }),
    deleteMyJyotishaReport: () => assert.fail('identity changes must not delete saved reports'),
    deleteMyGuestJyotishaReport: () => assert.fail('identity changes must not delete guest reports'),
  };
  const open = compileOpenForIdentityTest(source, state, chartSelectionGenerationRef, authService);
  const oldOpen = open('report-a');
  const emptyBirth = { name: '', gender: '', dateOfBirth: '', birthDateCalendar: 'ad', exactBirthTime: '', birthCountry: 'Nepal', birthCountryCode: 'NP', birthCity: 'Kathmandu' };
  const identityEffect = compileIdentityEffect(source, {
    ownerGenerationRef,
    chartSelectionGenerationRef,
    saveRequestRef,
    userId: 'account-b',
    requestedReportHandled,
    EMPTY_BIRTH: emptyBirth,
    setBirth: set(state, 'birth'),
    setLayout: set(state, 'layout'),
    setResult: set(state, 'result'),
    setCalculationInput: set(state, 'calculationInput'),
    setSavedChartId: set(state, 'savedChartId'),
    setSavedReport: set(state, 'savedReport'),
    setSavedKundalis: set(state, 'savedKundalis'),
    setGuestSession: set(state, 'guestSession'),
    setGuestActivity: set(state, 'guestActivity'),
    setSaveMessage: set(state, 'saveMessage'),
    setError: set(state, 'error'),
    setLoading: set(state, 'loading'),
    setSavingChart: set(state, 'savingChart'),
    setOpeningSavedKundaliId: set(state, 'openingSavedKundaliId'),
    setLoadingSavedKundalis: set(state, 'loadingSavedKundalis'),
    setLoadingGuestActivity: set(state, 'loadingGuestActivity'),
    setAccess: set(state, 'access'),
    setAccessError: set(state, 'accessError'),
    setSettings: set(state, 'settings'),
    setSettingsError: set(state, 'settingsError'),
    setSettingsLoaded: set(state, 'settingsLoaded'),
    setLoadingAccess: set(state, 'loadingAccess'),
    setReportLanguage: set(state, 'reportLanguage'),
    setReportPdfLanguage: set(state, 'reportPdfLanguage'),
    setReportPrintPdfLanguage: set(state, 'reportPrintPdfLanguage'),
    setPdfMessage: set(state, 'pdfMessage'),
    setReportDownloadState: set(state, 'reportDownloadState'),
    setReportPrintState: set(state, 'reportPrintState'),
    setReportDownloadLanguage: set(state, 'reportDownloadLanguage'),
    setReportPrintLanguage: set(state, 'reportPrintLanguage'),
    setDownloadingPdf: set(state, 'downloadingPdf'),
    setPrintingPdf: set(state, 'printingPdf'),
    setPlaceQuery: set(state, 'placeQuery'),
    setPlaceSuggestions: set(state, 'placeSuggestions'),
    setPlaceSearchStatus: set(state, 'placeSearchStatus'),
    setPlaceError: set(state, 'placeError'),
    setResolvingPlaceId: set(state, 'resolvingPlaceId'),
    setCountrySearch: set(state, 'countrySearch'),
    getStoredGuestSession: () => storedGuestSession,
    localStorage: {
      removeItem: () => assert.fail('the guest-transfer credential must remain in browser storage'),
    },
    authService,
  });

  const cleanup = identityEffect();
  await new Promise((resolve) => setImmediate(resolve));
  reportResponse.resolve({ data: {
    _id: 'report-a', title: 'Account A report', input: { name: 'Private account A', birthCountry: 'Nepal' },
    featureData: { privateMarker: 'account-a-response' },
  } });
  await oldOpen;

  assert.deepEqual(state.birth, emptyBirth);
  assert.equal(state.result, null);
  assert.equal(state.calculationInput, null);
  assert.equal(state.savedReport, null);
  assert.equal(state.savedChartId, '');
  assert.deepEqual(state.savedKundalis, [{ _id: 'report-b', title: 'Account B report' }]);
  assert.equal(state.access, null);
  assert.equal(state.accessError, '');
  assert.equal(state.settings, null);
  assert.equal(state.settingsLoaded, false);
  assert.equal(state.settingsError, '');
  assert.equal(state.loadingAccess, true);
  assert.equal(state.error, '');
  assert.equal(state.saveMessage, '');
  assert.equal(state.savingChart, false);
  assert.equal(state.openingSavedKundaliId, '');
  assert.equal(state.reportLanguage, 'en_ne');
  assert.equal(state.reportPdfLanguage, 'en_ne');
  assert.equal(state.reportPrintPdfLanguage, 'en_ne');
  assert.equal(state.pdfMessage, '');
  assert.equal(state.downloadingPdf, false);
  assert.equal(state.printingPdf, false);
  assert.deepEqual(state.reportDownloadState, {});
  assert.deepEqual(state.reportPrintState, {});
  assert.deepEqual(state.reportDownloadLanguage, {});
  assert.deepEqual(state.reportPrintLanguage, {});
  assert.deepEqual(state.guestActivity, []);
  assert.equal(state.guestSession, null);
  assert.equal(state.layout, 'north_indian');
  assert.equal(state.countrySearch, '');
  assert.equal(state.placeQuery, '');
  assert.deepEqual(state.placeSuggestions, []);
  assert.equal(state.placeSearchStatus, 'idle');
  assert.equal(state.placeError, '');
  assert.equal(state.resolvingPlaceId, '');
  assert.equal(requestedReportHandled.current, '');
  assert.equal(chartSelectionGenerationRef.current, 5);
  assert.equal(ownerGenerationRef.current, 6);
  assert.equal(saveRequestRef.current, 3);
  assert.equal(storedGuestSession.credential, 'guest-transfer-credential');
  assert.match(authServiceSource, /const guestSession = getStoredGuestSession\(\)/);
  assert.match(authServiceSource, /guestSessionCredential: guestSession\.credential/);
  cleanup();
});

test('a guest-session response arriving after an identity change cannot restore guest-private storage', async () => {
  const source = await readFile(astrologyPage, 'utf8');
  const saveSource = extractHandler(source, '  const saveKundali = async () => {', '\n\n  const handleChartLayoutChange =', 'saveKundali');
  const sessionResponse = deferred();
  const state = { savedChartId: '', savedReport: null, savedKundalis: [], saveMessage: '', savingChart: false, guestSession: null };
  const chartSelectionGenerationRef = { current: 3 };
  const ownerGenerationRef = { current: 5 };
  const saveRequestRef = { current: 2 };
  let storedCredential = null;
  let reportCreateCalls = 0;
  const save = compileHandler(saveSource, 'saveKundali', {
    chartSelectionGenerationRef,
    ownerGenerationRef,
    saveRequestRef,
    calculationInput: { name: 'Guest chart' },
    d1: { division: 'D1' },
    setSavingChart: set(state, 'savingChart'),
    setSaveMessage: set(state, 'saveMessage'),
    user: null,
    userId: '',
    authService: {
      createGuestSession: async () => sessionResponse.promise,
      createGuestJyotishaReport: async () => { reportCreateCalls += 1; return { data: { _id: 'guest-report' } }; },
    },
    birth: { gender: '' },
    layout: 'north_indian',
    setSavedChartId: set(state, 'savedChartId'),
    setSavedReport: set(state, 'savedReport'),
    setSavedKundalis: setList(state),
    getStoredGuestSession: () => null,
    localStorage: { setItem: (_key, value) => { storedCredential = value; } },
    GUEST_SESSION_STORAGE_KEY: 'guest-session',
    setGuestSession: set(state, 'guestSession'),
    refreshGuestActivity: async () => [],
  });

  const pendingSave = save();
  ownerGenerationRef.current += 1;
  chartSelectionGenerationRef.current += 1;
  saveRequestRef.current += 1;
  sessionResponse.resolve({ data: { guestId: 'late-guest', credential: 'late-credential', expiresAt: '2099-01-01T00:00:00Z' } });
  await pendingSave;

  assert.equal(storedCredential, null, 'a stale response must not write a new guest credential after the identity reset');
  assert.equal(state.guestSession, null);
  assert.equal(reportCreateCalls, 0, 'do not create a report under a guest owner after the account changed');
  assert.deepEqual(state.savedKundalis, []);
});

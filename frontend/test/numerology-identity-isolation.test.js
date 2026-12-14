import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const pageSource = await readFile(new URL('../src/pages/NumerologyPage.jsx', import.meta.url), 'utf8');

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
};

const extractBlock = (source, startMarker, endMarker, name) => {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.notEqual(start, -1, `expected to find ${name}`);
  assert.notEqual(end, -1, `expected to find the end of ${name}`);
  return source.slice(start, end).trim();
};

const compile = (source, name, bindings) => new Function(
  ...Object.keys(bindings),
  `${source}\nreturn ${name};`,
)(...Object.values(bindings));

const set = (state, key) => (value) => {
  state[key] = typeof value === 'function' ? value(state[key]) : value;
};

test('Numerology identity reset clears private result state and form values before the new identity is shown', () => {
  assert.ok(pageSource.includes('state.auth.user?._id || state.auth.user?.id'), 'the page selects the authenticated account id');
  assert.ok(pageSource.includes('state.auth.authStorageRevision'), 'cross-tab auth revisions are part of page identity');
  assert.ok(pageSource.includes('JSON.stringify([Boolean(isAuthenticated), userId, authStorageRevision])'), 'account id, authentication state, and cross-tab revision form the identity key');
  assert.ok(pageSource.includes('}, [identityKey, reset]);'), 'identity changes run a synchronous private-state reset');

  const resetSource = extractBlock(
    pageSource,
    '  useLayoutEffect(() => {\n    privateDataGenerationRef.current += 1;',
    '\n\n  useEffect(() => {',
    'Numerology private-state identity reset',
  );
  const state = {
    report: { fullName: 'Account A private result' }, activeReportInput: { fullName: 'Account A' },
    advancedReport: { private: true }, access: { advanced: { available: true } },
    settings: { isVisible: true }, settingsLoaded: true, savedReports: [{ _id: 'saved-a' }],
    reportsLoading: true, reportActionMessage: 'Account A message', accessError: 'old access error',
    settingsError: 'old settings error', error: 'old calculation error', advancedError: 'old advanced error',
    loading: true, advancedLoading: true, formValues: { fullName: 'Account A', dateOfBirth: '1996-04-14', comparisonDateOfBirth: '1987-04-23', methodId: 'pythagorean_v1' },
  };
  const privateDataGenerationRef = { current: 4 };
  const reportSelectionGenerationRef = { current: 2 };
  const calculationRequestRef = { current: 3 };
  const advancedRequestRef = { current: 1 };
  const saveRequestRef = { current: 4 };
  const savedReportsRequestRef = { current: 5 };
  let resetValues;
  let callback;
  const setters = Object.fromEntries(Object.keys(state).filter((key) => key !== 'formValues').map((key) => [
    `set${key[0].toUpperCase()}${key.slice(1)}`,
    set(state, key),
  ]));
  new Function(
    'useLayoutEffect', 'privateDataGenerationRef', 'reportSelectionGenerationRef', 'calculationRequestRef',
    'advancedRequestRef', 'saveRequestRef', 'savedReportsRequestRef', 'identityKey', 'reset', ...Object.keys(setters),
    `${resetSource};`,
  )(
    (next) => { callback = next; }, privateDataGenerationRef, reportSelectionGenerationRef, calculationRequestRef,
    advancedRequestRef, saveRequestRef, savedReportsRequestRef, 'authenticated:account-b:2',
    (values) => { resetValues = values; }, ...Object.values(setters),
  );
  callback();

  assert.equal(privateDataGenerationRef.current, 5);
  for (const key of ['report', 'activeReportInput', 'advancedReport', 'access', 'settings']) assert.equal(state[key], null);
  assert.equal(state.settingsLoaded, false);
  assert.equal(state.reportsLoading, false);
  assert.equal(state.reportActionMessage, '');
  assert.equal(state.accessError, '');
  assert.equal(state.settingsError, '');
  assert.equal(state.error, '');
  assert.equal(state.advancedError, '');
  assert.equal(state.loading, false);
  assert.equal(state.advancedLoading, false);
  assert.deepEqual(resetValues, { fullName: '', dateOfBirth: '', comparisonDateOfBirth: '', methodId: 'site_default' });
  assert.deepEqual(state.savedReports, [], 'only local account-scoped state is cleared; no delete request is issued');
});

test('a deferred basic calculation from account A cannot refill account B private results', async () => {
  const calculation = deferred();
  const handlerSource = extractBlock(
    pageSource,
    '  const onSubmit = async (values) => {',
    '\n\n  const onAdvanced =',
    'Numerology basic calculation handler',
  );
  const state = { report: null, activeReportInput: null, advancedReport: null, error: '', advancedError: '', loading: false, advancedLoading: true };
  const privateDataGenerationRef = { current: 8 };
  const calculationRequestRef = { current: 0 };
  const reportSelectionGenerationRef = { current: 0 };
  const advancedRequestRef = { current: 0 };
  const calculate = compile(handlerSource, 'onSubmit', {
    privateDataGenerationRef,
    calculationRequestRef,
    reportSelectionGenerationRef,
    advancedRequestRef,
    contentService: { calculateNumerology: async () => calculation.promise },
    setLoading: set(state, 'loading'),
    setError: set(state, 'error'),
    setAdvancedError: set(state, 'advancedError'),
    setAdvancedReport: set(state, 'advancedReport'),
    setAdvancedLoading: set(state, 'advancedLoading'),
    setReport: set(state, 'report'),
    setActiveReportInput: set(state, 'activeReportInput'),
  });

  const pending = calculate({ fullName: 'Account A', dateOfBirth: '1996-04-14', comparisonDateOfBirth: '', methodId: 'site_default' });
  privateDataGenerationRef.current += 1;
  state.report = null;
  state.activeReportInput = null;
  state.loading = false;
  calculation.resolve({ data: { fullName: 'Account A private result', marker: 'account-a' } });
  await pending;

  assert.equal(state.report, null);
  assert.equal(state.activeReportInput, null);
  assert.equal(state.loading, false);
});

test('a deferred saved-report list response is discarded after the identity effect is cleaned up', async () => {
  const reportList = deferred();
  const effectSource = extractBlock(
    pageSource,
    '  useEffect(() => {\n    let active = true;',
    '\n\n  const onSubmit = async (values) => {',
    'Numerology account data effect',
  );
  assert.ok(pageSource.includes('}, [isAuthenticated, userId, authStorageRevision, configurationAttempt]);'), 'account id and cross-tab auth revision rerun private data loading');

  const state = { access: null, settings: null, settingsLoaded: false, savedReports: [], reportsLoading: false, reportActionMessage: '', accessError: '', settingsError: '' };
  let startEffect;
  const privateDataGenerationRef = { current: 3 };
  const savedReportsRequestRef = { current: 0 };
  new Function(
    'useEffect', 'isAuthenticated', 'configurationAttempt', 'userId', 'authStorageRevision',
    'privateDataGenerationRef', 'savedReportsRequestRef', 'contentService', 'hasVerifiedNumerologySettings', 'setAccess', 'setSettings', 'setSettingsLoaded',
    'setSettingsError', 'setAccessError', 'setReportsLoading', 'setSavedReports', 'setReportActionMessage',
    `${effectSource};`,
  )(
    (effect) => { startEffect = effect; }, true, 0, 'account-a', 1, privateDataGenerationRef, savedReportsRequestRef,
    {
      getNumerologyAccess: async () => ({ data: { advanced: { available: true } } }),
      getNumerologySettings: async () => ({ data: { verified: true } }),
      getMyNumerologyReports: () => reportList.promise,
    }, () => true,
    set(state, 'access'), set(state, 'settings'), set(state, 'settingsLoaded'), set(state, 'settingsError'),
    set(state, 'accessError'), set(state, 'reportsLoading'), set(state, 'savedReports'), set(state, 'reportActionMessage'),
  );
  const cleanup = startEffect();
  privateDataGenerationRef.current += 1;
  cleanup();
  state.savedReports = [];
  reportList.resolve({ data: [{ _id: 'saved-account-a' }] });
  await new Promise((resolve) => setImmediate(resolve));

  assert.deepEqual(state.savedReports, []);
});

test('a deferred saved-report open from account A cannot refill account B results or form inputs', async () => {
  const savedResponse = deferred();
  const handlerSource = extractBlock(
    pageSource,
    '  const openSavedReport = async (id) => {',
    '\n\n  const deleteSavedReport =',
    'Numerology saved-report open handler',
  );
  const state = { report: null, activeReportInput: null, advancedReport: null, reportActionMessage: '', error: '', advancedError: '', advancedLoading: true, formValues: { fullName: '', dateOfBirth: '', comparisonDateOfBirth: '', methodId: 'site_default' } };
  const privateDataGenerationRef = { current: 2 };
  const reportSelectionGenerationRef = { current: 4 };
  const open = compile(handlerSource, 'openSavedReport', {
    privateDataGenerationRef,
    reportSelectionGenerationRef,
    advancedRequestRef: { current: 0 },
    contentService: { getMyNumerologyReport: async () => savedResponse.promise },
    setValue: (key, value) => { state.formValues[key] = value; },
    setReport: set(state, 'report'),
    setActiveReportInput: set(state, 'activeReportInput'),
    setAdvancedReport: set(state, 'advancedReport'),
    setAdvancedLoading: set(state, 'advancedLoading'),
    setError: set(state, 'error'),
    setAdvancedError: set(state, 'advancedError'),
    setReportActionMessage: set(state, 'reportActionMessage'),
  });

  const pending = open('saved-account-a');
  privateDataGenerationRef.current += 1;
  reportSelectionGenerationRef.current += 1;
  savedResponse.resolve({ data: {
    title: 'Account A saved numerology',
    input: { fullName: 'Account A', dateOfBirth: '1996-04-14', methodId: 'site_default' },
    basic: { fullName: 'Account A private saved result' },
    advanced: null,
  } });
  await pending;

  assert.equal(state.report, null);
  assert.equal(state.activeReportInput, null);
  assert.deepEqual(state.formValues, { fullName: '', dateOfBirth: '', comparisonDateOfBirth: '', methodId: 'site_default' });
  assert.equal(state.reportActionMessage, '');
});

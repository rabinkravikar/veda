import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const dashboardPage = new URL('../src/pages/dashboards/UserDashboardPage.jsx', import.meta.url);

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
};

const set = (state, key) => (value) => {
  state[key] = typeof value === 'function' ? value(state[key]) : value;
};

const compileDataEffect = (source, bindings) => {
  const marker = '    dispatch(fetchMyBookings());';
  const markerIndex = source.indexOf(marker);
  assert.notEqual(markerIndex, -1, 'expected the dashboard account-data request effect');
  const start = source.lastIndexOf('  useEffect(() => {', markerIndex);
  const end = source.indexOf('\n\n  const openChat', start);
  assert.notEqual(start, -1, 'expected the start of the dashboard account-data effect');
  assert.notEqual(end, -1, 'expected the end of the dashboard account-data effect');
  const effectSource = source.slice(start, end);
  const factory = new Function(
    ...Object.keys(bindings),
    `let callback; const useEffect = (next) => { callback = next; }; ${effectSource} return callback;`,
  );
  return factory(...Object.values(bindings));
};

const makeEffectBindings = (state, user, reportRequest, privateDataGenerationRef) => ({
  dispatch: () => {},
  fetchMyBookings: () => ({}),
  authService: {
    getNotifications: async () => ({ data: [] }),
    getReadingHistory: async () => ({ data: [] }),
    getMyJyotishaReports: () => reportRequest.promise,
    getMyNumerologyReports: async () => ({ data: [] }),
  },
  membershipService: { getMine: async () => ({ data: null }) },
  setNotifications: set(state, 'notifications'),
  setReadingHistory: set(state, 'readingHistory'),
  setMembershipData: set(state, 'membershipData'),
  setSavedKundalisLoading: set(state, 'savedKundalisLoading'),
  setSavedKundalisError: set(state, 'savedKundalisError'),
  setSavedKundalis: set(state, 'savedKundalis'),
  setNumerologyReports: set(state, 'numerologyReports'),
  user,
  userId: String(user?._id || user?.id || ''),
  privateDataGenerationRef,
});

test('a late account A report-list response cannot replace account B Kundalis after an identity switch', async () => {
  const source = await readFile(dashboardPage, 'utf8');
  const reportA = deferred();
  const reportB = deferred();
  const state = { savedKundalis: [], savedKundalisLoading: false, savedKundalisError: '' };
  const privateDataGenerationRef = { current: 0 };

  const effectA = compileDataEffect(source, makeEffectBindings(state, { _id: 'account-a' }, reportA, privateDataGenerationRef));
  const cleanupA = effectA();
  privateDataGenerationRef.current += 1;
  cleanupA?.();
  state.savedKundalis = [];
  const effectB = compileDataEffect(source, makeEffectBindings(state, { _id: 'account-b' }, reportB, privateDataGenerationRef));
  const cleanupB = effectB();

  reportB.resolve({ data: [{ _id: 'kundali-b', title: 'Account B chart' }] });
  await new Promise((resolve) => setImmediate(resolve));
  reportA.resolve({ data: [{ _id: 'kundali-a', title: 'Account A chart' }] });
  await new Promise((resolve) => setImmediate(resolve));

  assert.deepEqual(state.savedKundalis.map(({ _id }) => _id), ['kundali-b']);
  cleanupB?.();
});

const compileNamedHandler = (source, startMarker, endMarker, name, bindings) => {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.notEqual(start, -1, `expected to find ${name} in UserDashboardPage`);
  assert.notEqual(end, -1, `expected to find the end of ${name} in UserDashboardPage`);
  const handlerSource = source.slice(start, end).trim();
  const factory = new Function(...Object.keys(bindings), `${handlerSource}\nreturn ${name};`);
  return factory(...Object.values(bindings));
};

test('the dashboard identity layout effect clears Kundali and birth-profile state before account B is displayed', async () => {
  const source = await readFile(dashboardPage, 'utf8');
  const state = {
    notifications: [{ _id: 'notice-a' }], readingHistory: [{ _id: 'reading-a' }], membershipData: { current: 'A' },
    savedKundalis: [{ _id: 'kundali-a' }], savedKundalisLoading: false, savedKundalisError: 'old error',
    reportDownloadState: { 'kundali-a': 'loading' }, reportPrintState: { 'kundali-a': 'loading' },
    reportDownloadLanguage: { 'kundali-a': 'ne' }, reportPrintLanguage: { 'kundali-a': 'ne' },
    numerologyReports: [{ _id: 'numerology-a' }], profileDraft: { dateOfBirth: '1990-01-01' },
    profileSaving: true, passwordDraft: { currentPassword: 'old-secret' }, passwordSaving: true,
  };
  const privateDataGenerationRef = { current: 4 };
  const startMarker = '  useLayoutEffect(() => {\n    privateDataGenerationRef.current += 1;';
  const start = source.indexOf(startMarker);
  const end = source.indexOf('\n  }, [userId]);', start);
  assert.notEqual(start, -1, 'expected the dashboard identity reset layout effect');
  assert.notEqual(end, -1, 'expected the end of the dashboard identity reset layout effect');
  const effectSource = source.slice(start, end + '\n  }, [userId]);'.length);
  let callback;
  const setters = Object.fromEntries(Object.keys(state).map((key) => [
    `set${key[0].toUpperCase()}${key.slice(1)}`,
    (value) => { state[key] = typeof value === 'function' ? value(state[key]) : value; },
  ]));
  const emptyProfile = { fullName: '', phone: '', preferredLanguage: 'en', dateOfBirth: '', timeOfBirth: '', placeOfBirth: '', timezone: '', gotra: '' };
  new Function('useLayoutEffect', 'privateDataGenerationRef', 'userId', 'EMPTY_PROFILE', ...Object.keys(setters), `${effectSource};`)(
    (next) => { callback = next; }, privateDataGenerationRef, 'account-b', emptyProfile, ...Object.values(setters),
  );
  callback();

  assert.equal(privateDataGenerationRef.current, 5);
  assert.deepEqual(state.savedKundalis, []);
  assert.deepEqual(state.profileDraft, emptyProfile);
  assert.deepEqual(state.reportDownloadState, {});
  assert.deepEqual(state.reportPrintState, {});
  assert.deepEqual(state.numerologyReports, []);
  assert.deepEqual(state.passwordDraft, { currentPassword: '', newPassword: '', confirmPassword: '' });
});

test('a late Kundali download response is discarded after the dashboard owner changes', async () => {
  const source = await readFile(dashboardPage, 'utf8');
  const response = deferred();
  const privateDataGenerationRef = { current: 2 };
  const state = { reportDownloadState: {} };
  let createdUrls = 0;
  let clicked = 0;
  const anchor = { click: () => { clicked += 1; }, remove: () => {} };
  const download = compileNamedHandler(source, '  const downloadReport = async (report) => {', '\n\n  const printReport =', 'downloadReport', {
    privateDataGenerationRef,
    reportLanguages: () => [{ value: 'en' }],
    reportDownloadLanguage: {},
    setReportDownloadState: set(state, 'reportDownloadState'),
    authService: { downloadMyJyotishaReportPdf: () => response.promise },
    URL: { createObjectURL: () => { createdUrls += 1; return 'blob:private-report'; }, revokeObjectURL: () => {} },
    document: { createElement: () => anchor, body: { appendChild: () => {} } },
    window: { setTimeout: () => {} },
    dispatch: () => {},
    showToast: (payload) => payload,
  });

  const pendingDownload = download({ _id: 'kundali-a', access: { canDownload: true } });
  privateDataGenerationRef.current += 1;
  response.resolve(new Blob(['private account A PDF'], { type: 'application/pdf' }));
  await pendingDownload;

  assert.equal(createdUrls, 0);
  assert.equal(clicked, 0);
});

test('a late Kundali print response closes the pre-opened tab without loading account A PDF after an identity change', async () => {
  const source = await readFile(dashboardPage, 'utf8');
  const response = deferred();
  const privateDataGenerationRef = { current: 7 };
  const state = { reportPrintState: {} };
  const loadedUrls = [];
  const printWindow = {
    closed: false,
    opener: 'same-origin',
    location: { replace: (url) => loadedUrls.push(url) },
    close() { this.closed = true; },
  };
  const openJyotishaPdfForPrinting = async (requestPdf) => {
    try {
      const blob = await requestPdf();
      if (!printWindow.closed) printWindow.location.replace(blob);
    } catch (error) {
      if (!printWindow.closed) printWindow.close();
      throw error;
    }
  };
  const toasts = [];
  const print = compileNamedHandler(source, '  const printReport = async (report) => {', '\n\n  const bookmarkGroups =', 'printReport', {
    privateDataGenerationRef,
    reportLanguages: () => [{ value: 'en' }],
    reportPrintLanguage: {},
    setReportPrintState: set(state, 'reportPrintState'),
    authService: { printMyJyotishaReportPdf: () => response.promise },
    openJyotishaPdfForPrinting,
    dispatch: (toast) => toasts.push(toast),
    showToast: (payload) => payload,
  });

  const pendingPrint = print({ _id: 'kundali-a', access: { canPrint: true } });
  privateDataGenerationRef.current += 1;
  response.resolve(new Blob(['private account A PDF'], { type: 'application/pdf' }));
  await pendingPrint;

  assert.equal(printWindow.closed, true);
  assert.deepEqual(loadedUrls, []);
  assert.deepEqual(toasts, []);
});

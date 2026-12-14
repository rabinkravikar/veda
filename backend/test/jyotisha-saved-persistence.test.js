import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const childPath = path.join(backendRoot, 'test-support/jyotisha-saved-child.js');
const runPhase = (phase, databasePath, input = {}) => new Promise((resolve, reject) => {
  const child = fork(childPath, [phase], {
    cwd: backendRoot,
    execArgv: [],
    stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    env: {
      ...process.env,
      NODE_ENV: 'test',
      MONGODB_URI: '',
      VEDA_LOCAL_DB_PATH: databasePath,
    },
  });
  let result;
  child.on('message', (message) => { result = message; });
  child.on('error', () => reject(new Error(`Saved Kundali ${phase} process could not start.`)));
  child.on('exit', (code) => {
    if (code !== 0 || !result || result.error) {
      reject(new Error(`Saved Kundali ${phase} process failed.`));
      return;
    }
    resolve(result);
  });
  if (Object.keys(input).length) child.send(input);
});

test('saved Kundali remains openable after an application restart and stays private to its owner', async () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'jyotisha-saved-restart-'));
  const databasePath = path.join(directory, 'saved-kundali.sqlite');
  try {
    const saved = await runPhase('save', databasePath);
    assert.equal(saved.title, 'Restart Owner · 1996-04-14');
    const reopened = await runPhase('reopen', databasePath, saved);
    assert.equal(reopened.listCount, 1);
    assert.equal(reopened.restoredId, saved.reportId);
    assert.equal(reopened.restoredTitle, saved.title);
    assert.equal(reopened.restoredBirthCity, 'Kathmandu');
    assert.equal(reopened.listedChartLayout, 'south_indian');
    assert.equal(reopened.restoredChartLayout, 'south_indian');
    assert.equal(reopened.restoredInputChartLayout, 'south_indian');
    assert.equal(reopened.d1Restored, true);
    assert.equal(reopened.otherListCount, 0);
    assert.equal(reopened.otherReadStatus, 404);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

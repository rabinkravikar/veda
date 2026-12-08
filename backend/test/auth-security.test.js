import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const childPath = path.join(backendRoot, 'test-support/auth-security-child.js');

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
  child.on('error', () => reject(new Error(`Temporary auth security ${phase} process could not start.`)));
  child.on('exit', (code) => {
    if (code !== 0 || !result || result.error) {
      reject(new Error(`Temporary auth security ${phase} process failed.`));
      return;
    }
    resolve(result);
  });
  if (Object.keys(input).length) child.send(input);
});

test('password change, token revocation, ownership boundaries, logout, and restart persistence use only a temporary SQLite database', async () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'veda-auth-security-'));
  const databasePath = path.join(directory, 'auth-security.sqlite');
  try {
    const first = await runPhase('change-password', databasePath);
    assert.equal(first.anonymousChangeStatus, 401);
    assert.equal(first.anonymousLogoutStatus, 401);
    assert.equal(first.wrongCurrentPasswordStatus, 401);
    assert.equal(first.successfulChangeStatus, 200);
    assert.equal(first.usernameLoginStatus, 200);
    assert.equal(first.oldTokenAfterChangeStatus, 401);
    assert.equal(first.oldPasswordAfterChangeStatus, 401);
    assert.equal(first.newPasswordStatus, 200);
    assert.equal(first.adminRouteDeniedStatus, 403);
    assert.equal(first.otherAccountReportCount, 0);
    assert.equal(first.otherAccountReportReadStatus, 404);
    assert.equal(typeof first.currentToken, 'string');

    const second = await runPhase('logout', databasePath, { token: first.currentToken });
    assert.equal(second.passwordChangeRevocationSurvivedRestartStatus, 200);
    assert.equal(second.oldPasswordAfterRestartStatus, 401);
    assert.equal(second.newPasswordAfterRestartStatus, 200);
    assert.equal(second.logoutStatus, 200);
    assert.equal(second.firstSessionAfterLogoutStatus, 401);
    assert.equal(second.secondSessionAfterLogoutStatus, 401);
    assert.equal(typeof second.tokenForPostLogoutRestart, 'string');

    const third = await runPhase('verify-logout', databasePath, { token: second.tokenForPostLogoutRestart });
    assert.equal(third.revokedTokenAfterRestartStatus, 401);
    assert.equal(third.newPasswordAfterLogoutRestartStatus, 200);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

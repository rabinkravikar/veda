import app from '../src/app.js';
import { initializeLocalStore } from '../src/utils/localStore.js';

const OLD_PASSWORD = 'OldPass6';
const NEW_PASSWORD = 'NewPass6';
const OWNER_EMAIL = 'auth-security-owner@example.test';
const OTHER_EMAIL = 'auth-security-other@example.test';

const requireStatus = (response, expected, label) => {
  if (response.status !== expected) throw new Error(`${label}: unexpected HTTP status`);
};

const sendJson = async (baseUrl, route, { token, method = 'GET', body } = {}) => {
  const response = await fetch(`${baseUrl}${route}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  return response;
};

const main = async () => {
  initializeLocalStore();
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
  const phase = process.argv[2];
  let result;

  try {
    if (phase === 'change-password') {
      const anonymousChange = await sendJson(baseUrl, '/auth/change-password', {
        method: 'POST', body: { currentPassword: OLD_PASSWORD, newPassword: NEW_PASSWORD },
      });
      requireStatus(anonymousChange, 401, 'password change must require authentication');
      const anonymousLogout = await sendJson(baseUrl, '/auth/logout', { method: 'POST', body: {} });
      requireStatus(anonymousLogout, 401, 'logout revocation must require authentication');

      const registration = await sendJson(baseUrl, '/auth/register', {
        method: 'POST',
        body: {
          fullName: 'Temporary Security Owner', email: OWNER_EMAIL, password: OLD_PASSWORD,
          role: 'super_admin', isActive: false,
        },
      });
      requireStatus(registration, 201, 'temporary owner account registration');
      const account = (await registration.json()).data;
      if (account.user.role !== 'user' || account.user.isActive !== true) throw new Error('public registration role boundary failed');
      if (Object.hasOwn(account.user, 'passwordHash')) throw new Error('password hash was exposed');
      const oldToken = account.accessToken;
      const usernameLogin = await sendJson(baseUrl, '/auth/login', {
        method: 'POST', body: { identifier: account.user.username, password: OLD_PASSWORD },
      });
      requireStatus(usernameLogin, 200, 'new username login on local SQLite');

      const wrongCurrentPassword = await sendJson(baseUrl, '/auth/change-password', {
        token: oldToken, method: 'POST', body: { currentPassword: 'Wrong-Temporary-Password!', newPassword: NEW_PASSWORD },
      });
      requireStatus(wrongCurrentPassword, 401, 'wrong current password');
      const priorSessionStillValid = await sendJson(baseUrl, '/auth/me', { token: oldToken });
      requireStatus(priorSessionStillValid, 200, 'wrong password must not mutate account or sessions');

      const changed = await sendJson(baseUrl, '/auth/change-password', {
        token: oldToken, method: 'POST', body: { currentPassword: OLD_PASSWORD, newPassword: NEW_PASSWORD },
      });
      requireStatus(changed, 200, 'correct current password change');
      const oldTokenAfterChange = await sendJson(baseUrl, '/auth/me', { token: oldToken });
      requireStatus(oldTokenAfterChange, 401, 'password change revokes old access tokens');
      const oldCredentialLogin = await sendJson(baseUrl, '/auth/login', {
        method: 'POST', body: { email: OWNER_EMAIL, password: OLD_PASSWORD },
      });
      requireStatus(oldCredentialLogin, 401, 'old password must stop working');
      const newCredentialLogin = await sendJson(baseUrl, '/auth/login', {
        method: 'POST', body: { email: OWNER_EMAIL, password: NEW_PASSWORD },
      });
      requireStatus(newCredentialLogin, 200, 'new password must work');
      const currentToken = (await newCredentialLogin.json()).data.accessToken;

      const reportResponse = await sendJson(baseUrl, '/users/numerology-reports', {
        token: currentToken,
        method: 'POST',
        body: { fullName: 'Temporary Report Owner', dateOfBirth: '1996-04-14', reportType: 'basic' },
      });
      requireStatus(reportResponse, 201, 'temporary owner-scoped report creation');
      const report = (await reportResponse.json()).data;
      const otherRegistration = await sendJson(baseUrl, '/auth/register', {
        method: 'POST',
        body: { fullName: 'Temporary Other User', email: OTHER_EMAIL, password: OLD_PASSWORD },
      });
      requireStatus(otherRegistration, 201, 'second temporary account registration');
      const other = (await otherRegistration.json()).data;
      const otherToken = other.accessToken;
      const adminDenied = await sendJson(baseUrl, '/admin/overview', { token: otherToken });
      requireStatus(adminDenied, 403, 'ordinary account must not access admin routes');
      const otherReports = await sendJson(baseUrl, '/users/numerology-reports', { token: otherToken });
      requireStatus(otherReports, 200, 'second account private report list');
      if ((await otherReports.json()).data.length !== 0) throw new Error('private reports crossed account ownership boundary');
      const otherReportRead = await sendJson(baseUrl, `/users/numerology-reports/${encodeURIComponent(report._id)}`, { token: otherToken });
      requireStatus(otherReportRead, 404, 'another account private report access');

      result = {
        anonymousChangeStatus: anonymousChange.status,
        anonymousLogoutStatus: anonymousLogout.status,
        wrongCurrentPasswordStatus: wrongCurrentPassword.status,
        successfulChangeStatus: changed.status,
        usernameLoginStatus: usernameLogin.status,
        oldTokenAfterChangeStatus: oldTokenAfterChange.status,
        oldPasswordAfterChangeStatus: oldCredentialLogin.status,
        newPasswordStatus: newCredentialLogin.status,
        adminRouteDeniedStatus: adminDenied.status,
        otherAccountReportCount: 0,
        otherAccountReportReadStatus: otherReportRead.status,
        currentToken,
      };
    } else if (phase === 'logout') {
      const input = await new Promise((resolve) => process.once('message', resolve));
      const tokenBeforeRestart = input?.token;
      if (typeof tokenBeforeRestart !== 'string' || !tokenBeforeRestart) throw new Error('restart test token unavailable');
      const priorTokenCheck = await sendJson(baseUrl, '/auth/me', { token: tokenBeforeRestart });
      requireStatus(priorTokenCheck, 200, 'password change revocation must survive first restart');
      const oldCredentialLogin = await sendJson(baseUrl, '/auth/login', {
        method: 'POST', body: { email: OWNER_EMAIL, password: OLD_PASSWORD },
      });
      requireStatus(oldCredentialLogin, 401, 'old password must remain invalid after restart');
      const newCredentialLogin = await sendJson(baseUrl, '/auth/login', {
        method: 'POST', body: { email: OWNER_EMAIL, password: NEW_PASSWORD },
      });
      requireStatus(newCredentialLogin, 200, 'password hash must survive restart');
      const secondSessionToken = (await newCredentialLogin.json()).data.accessToken;
      const revoked = await sendJson(baseUrl, '/auth/logout', { token: secondSessionToken, method: 'POST', body: {} });
      requireStatus(revoked, 200, 'authenticated logout must revoke sessions');
      const firstSessionAfterLogout = await sendJson(baseUrl, '/auth/me', { token: tokenBeforeRestart });
      const secondSessionAfterLogout = await sendJson(baseUrl, '/auth/me', { token: secondSessionToken });
      requireStatus(firstSessionAfterLogout, 401, 'logout must revoke other active account sessions');
      requireStatus(secondSessionAfterLogout, 401, 'logout must revoke the current account session');
      result = {
        passwordChangeRevocationSurvivedRestartStatus: priorTokenCheck.status,
        oldPasswordAfterRestartStatus: oldCredentialLogin.status,
        newPasswordAfterRestartStatus: newCredentialLogin.status,
        logoutStatus: revoked.status,
        firstSessionAfterLogoutStatus: firstSessionAfterLogout.status,
        secondSessionAfterLogoutStatus: secondSessionAfterLogout.status,
        tokenForPostLogoutRestart: tokenBeforeRestart,
      };
    } else if (phase === 'verify-logout') {
      const input = await new Promise((resolve) => process.once('message', resolve));
      const tokenAfterLogout = input?.token;
      if (typeof tokenAfterLogout !== 'string' || !tokenAfterLogout) throw new Error('logout restart test token unavailable');
      const revokedToken = await sendJson(baseUrl, '/auth/me', { token: tokenAfterLogout });
      requireStatus(revokedToken, 401, 'logout revocation must survive second restart');
      const newCredentialLogin = await sendJson(baseUrl, '/auth/login', {
        method: 'POST', body: { email: OWNER_EMAIL, password: NEW_PASSWORD },
      });
      requireStatus(newCredentialLogin, 200, 'changed password remains persisted after logout restart');
      result = { revokedTokenAfterRestartStatus: revokedToken.status, newPasswordAfterLogoutRestartStatus: newCredentialLogin.status };
    } else {
      throw new Error('unknown auth security test phase');
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  process.send(result);
};

main().then(() => {
  process.exit(0);
}).catch(() => {
  if (process.connected) process.send({ error: 'Temporary auth security test process failed.' }, () => process.exit(1));
  else process.exit(1);
});

#!/usr/bin/env node
/*
 * Zero-dependency responsive smoke test.
 * Runs Vite and the backend with a minimal, non-production environment and a fresh
 * temporary SQLite database. No repository data, credentials, or external providers
 * are used; uncaught page exceptions and console errors are treated as failures.
 */
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';

const ROOT = new URL('../..', import.meta.url).pathname;
const FRONTEND = join(ROOT, 'frontend');
const BACKEND = join(ROOT, 'backend');
const PUBLIC_ROUTES = [
  '/', '/about', '/vedic-knowledge', '/scriptures', '/mantras', '/bhajans', '/shlokas', '/puja-paddhati',
  '/astrology', '/numerology', '/calendar', '/pandits', '/consultations', '/articles',
  '/tantra-agama', '/yoga-meditation', '/contact', '/membership', '/search?q=veda', '/login', '/register',
];
const PROTECTED_ROUTES = ['/dashboard/user', '/dashboard/practitioner', '/dashboard/admin'];
const VIEWPORTS = [360, 390];
const timeoutMs = 20_000;
let tempDir;
let vite;
let backend;
let browser;
let cdp;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}
function waitFor(proc, pattern, label) {
  return new Promise((resolve, reject) => {
    let output = '';
    const timer = setTimeout(() => reject(new Error(`${label} did not become ready within ${timeoutMs}ms\n${output}`)), timeoutMs);
    const onData = (chunk) => {
      output += chunk.toString();
      if (pattern.test(output)) {
        clearTimeout(timer);
        proc.stdout?.off('data', onData);
        proc.stderr?.off('data', onData);
        resolve(output);
      }
    };
    proc.stdout?.on('data', onData);
    proc.stderr?.on('data', onData);
    proc.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`${label} exited before becoming ready (code ${code})\n${output}`));
    });
  });
}
async function stop(proc) {
  if (!proc || proc.exitCode !== null) return;
  proc.kill('SIGTERM');
  await Promise.race([new Promise((resolve) => proc.once('exit', resolve)), sleep(3_000)]);
  if (proc.exitCode === null) proc.kill('SIGKILL');
}

class CDP {
  constructor(ws) { this.ws = ws; this.next = 0; this.pending = new Map(); this.events = new Map(); }
  send(method, params = {}) {
    const id = ++this.next;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  on(method, fn) { const list = this.events.get(method) || []; list.push(fn); this.events.set(method, list); }
  emit(message) { for (const fn of this.events.get(message.method) || []) fn(message.params); }
  async close() { if (this.ws.readyState === WebSocket.OPEN) this.ws.close(); }
}
async function connect(url) {
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
  const connection = new CDP(ws);
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && connection.pending.has(message.id)) {
      const { resolve, reject } = connection.pending.get(message.id);
      connection.pending.delete(message.id);
      message.error ? reject(new Error(`${message.error.message} (${message.error.code})`)) : resolve(message.result);
    } else if (message.method) connection.emit(message);
  });
  return connection;
}
async function evaluate(expression, awaitPromise = true) {
  const result = await cdp.send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true, userGesture: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text || 'page evaluation failed');
  return result.result?.value;
}
async function navigate(url) {
  await cdp.send('Page.navigate', { url });
  await sleep(900);
  return evaluate('location.href');
}
function assert(condition, message) { if (!condition) throw new Error(message); }

async function main() {
  tempDir = await mkdtemp(join(tmpdir(), 'veda-mobile-smoke-'));
  const vitePort = await freePort();
  const backendPort = await freePort();
  const browserPort = await freePort();
  const base = `http://127.0.0.1:${vitePort}`;
  const env = {
    PATH: process.env.PATH || '/usr/bin:/bin', HOME: tempDir, NODE_ENV: 'test',
    VITE_API_BASE_URL: `http://127.0.0.1:${backendPort}/api/v1`,
    VITE_SOCKET_URL: `http://127.0.0.1:${backendPort}`, VITE_DEFAULT_LANG: 'en',
  };
  const backendEnv = {
    ...env, PORT: String(backendPort), CLIENT_URL: base, MONGODB_URI: '',
    JWT_SECRET: 'local-system-test-secret-never-for-production-2026',
    VEDA_LOCAL_DB_PATH: join(tempDir, 'veda-mobile-smoke.sqlite'), PAYMENT_PROVIDER: 'disabled',
    CLOUDINARY_CLOUD_NAME: '', CLOUDINARY_API_KEY: '', CLOUDINARY_API_SECRET: '',
    SMTP_HOST: '', SMTP_USER: '', SMTP_PASS: '',
  };
  backend = spawn(process.execPath, ['src/server.js'], { cwd: BACKEND, env: backendEnv, stdio: ['ignore', 'pipe', 'pipe'] });
  await waitFor(backend, /Backend server running on http:\/\/localhost:/, 'isolated backend');
  vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(vitePort)], { cwd: FRONTEND, env, stdio: ['ignore', 'pipe', 'pipe'] });
  await waitFor(vite, /Local:\s+http:\/\/127\.0\.0\.1:/, 'Vite');
  browser = spawn('/usr/bin/chromium', ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', `--remote-debugging-port=${browserPort}`, `--user-data-dir=${tempDir}/chrome`, 'about:blank'], { stdio: ['ignore', 'pipe', 'pipe'] });
  await waitFor(browser, /DevTools listening on ws:\/\//, 'Chromium');
  const target = await (await fetch(`http://127.0.0.1:${browserPort}/json/new?${encodeURIComponent(base + '/')}`, { method: 'PUT' })).json();
  cdp = await connect(target.webSocketDebuggerUrl);
  await cdp.send('Page.enable'); await cdp.send('Runtime.enable'); await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  const errors = [];
  cdp.on('Runtime.exceptionThrown', ({ exceptionDetails }) => errors.push(`uncaught exception: ${exceptionDetails.exception?.description || exceptionDetails.text}`));
  cdp.on('Runtime.consoleAPICalled', ({ type, args }) => { if (type === 'error') errors.push(`console.error: ${args.map((a) => a.value ?? a.description ?? '').join(' ')}`); });
  const failures = [];
  const check = async (route, width) => {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true });
    const href = await navigate(base + route);
    const state = await evaluate(`(() => { const b=document.body, d=document.documentElement, root=document.querySelector('#root'); const nodes=[...document.querySelectorAll('body *')].map(el=>{const r=el.getBoundingClientRect();return {tag:el.tagName.toLowerCase(),className:typeof el.className==='string'?el.className:'',text:(el.innerText||'').trim().slice(0,55),left:Math.round(r.left),right:Math.round(r.right),width:Math.round(r.width),scrollWidth:el.scrollWidth,clientWidth:el.clientWidth};}); const overflowNodes=nodes.filter(el=>el.width&&(el.left< -1||el.right>innerWidth+1)).slice(0,8); const scrollNodes=nodes.filter(el=>el.scrollWidth>el.clientWidth+2).slice(0,8); return {href:location.href, scrollWidth:Math.max(d.scrollWidth,b?.scrollWidth||0), clientWidth:d.clientWidth, hasRoot:!!root, rootTextLength:root?.innerText?.trim().length||0, title:document.title,overflowNodes,scrollNodes,body:{scrollWidth:b?.scrollWidth,clientWidth:b?.clientWidth},doc:{scrollWidth:d.scrollWidth,clientWidth:d.clientWidth}}; })()`);
    assert(state.hasRoot, `${route} at ${width}px has no #root`);
    assert(state.rootTextLength > 20, `${route} at ${width}px did not render the application shell`);
    assert(state.scrollWidth <= width + 1, `${route} at ${width}px overflows horizontally: scrollWidth=${state.scrollWidth}, viewport=${width}; offending elements=${JSON.stringify(state.overflowNodes)}, scroll containers=${JSON.stringify(state.scrollNodes)}, body=${JSON.stringify(state.body)}, document=${JSON.stringify(state.doc)}`);
    if (route === '/' && width === 360) {
      const drawer = await evaluate(`(() => { const button=document.querySelector('button[aria-controls="mobile-navigation-drawer"]'); if (!button) return {button:false}; const r=button.getBoundingClientRect(); return {button:true, visible:r.width>0&&r.height>0}; })()`);
      assert(drawer.button && drawer.visible, `mobile hamburger is not visible at ${width}px`);
      await evaluate(`(() => { document.querySelector('button[aria-controls="mobile-navigation-drawer"]').click(); return true; })()`);
      await sleep(100);
      const opened = await evaluate(`(() => { const button=document.querySelector('button[aria-controls="mobile-navigation-drawer"]'); return button.getAttribute('aria-expanded')==='true' && !!document.querySelector('#mobile-navigation-drawer input[aria-label="Search Veda Dharma"]'); })()`);
      assert(opened, `mobile drawer did not open at ${width}px`);
    }
    return { href, width, scrollWidth: state.scrollWidth };
  };
  const results = [];
  for (const width of VIEWPORTS) for (const route of PUBLIC_ROUTES) {
    try { results.push(await check(route, width)); console.log(`PASS ${width}px ${route}`); } catch (error) { failures.push(`${width}px ${route}: ${error.message}`); console.error(`FAIL ${width}px ${route}: ${error.message}`); }
  }
  for (const route of PROTECTED_ROUTES) {
    try {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
      const href = await navigate(base + route);
      assert(new URL(href).pathname === '/login', `${route} redirected to ${href}, expected /login`);
      console.log(`PASS auth redirect ${route} -> /login`);
    } catch (error) { failures.push(`auth ${route}: ${error.message}`); console.error(`FAIL auth ${route}: ${error.message}`); }
  }
  if (errors.length) failures.push(`browser runtime/console errors:\n  ${errors.join('\n  ')}`);
  console.log(`\nChecked ${results.length} public route/viewport combinations and ${PROTECTED_ROUTES.length} protected redirects.`);
  if (failures.length) throw new Error(`\n${failures.join('\n')}`);
}

try { await main(); console.log('MOBILE SMOKE PASSED'); }
catch (error) { console.error(`MOBILE SMOKE FAILED${error.message ? `: ${error.message}` : ''}`); process.exitCode = 1; }
finally {
  await cdp?.close().catch(() => {});
  await stop(browser); await stop(vite); await stop(backend);
  if (tempDir) await rm(tempDir, { recursive: true, force: true });
}

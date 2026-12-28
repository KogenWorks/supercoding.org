import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const SITE = 'https://supercoding.org';
const FRAMER = 'https://framer.example/';
const PLAUSIBLE_SCRIPT = 'https://plausible.io/js/pa-yvnm6AjcUCq_aI0LiwDjf.js';
const PLAUSIBLE_EVENT = 'https://plausible.io/api/event';
const FONT_FILE = 'https://fonts.gstatic.com/s/stub.woff2';
const SUCCESS = 'You are on the list. Expect one concise issue per week.';
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
};

export function headersFor(headersFile, url) {
  if (!fs.existsSync(headersFile)) return new Map();
  const headers = new Map();
  const { pathname } = new URL(url);
  let applies = false;
  for (const line of fs.readFileSync(headersFile, 'utf8').split(/\r?\n/)) {
    const text = line.trim();
    if (!text || text.startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      const source = text
        .split('*')
        .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
        .join('.*');
      applies = new RegExp(`^${source}$`).test(text.startsWith('https://') ? url : pathname);
      continue;
    }
    if (!applies) continue;
    if (text.startsWith('! ')) {
      headers.delete(text.slice(2).trim().toLowerCase());
      continue;
    }
    const colon = text.indexOf(':');
    if (colon < 1) throw new Error(`Invalid _headers line: ${line}`);
    const name = text.slice(0, colon).trim().toLowerCase();
    const value = text.slice(colon + 1).trim();
    headers.set(name, headers.has(name) ? `${headers.get(name)}, ${value}` : value);
  }
  return headers;
}

function findChrome() {
  if (process.env.CHROME_BIN && fs.existsSync(process.env.CHROME_BIN)) return process.env.CHROME_BIN;
  for (const name of ['google-chrome', 'chromium', 'chromium-browser']) {
    for (const dir of (process.env.PATH || '').split(path.delimiter).filter(Boolean)) {
      if (fs.existsSync(path.join(dir, name))) return path.join(dir, name);
    }
  }
  throw new Error('No Chrome or Chromium binary found in CHROME_BIN or PATH');
}

function launchChrome() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-headers-'));
  const proc = spawn(
    findChrome(),
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--disable-background-networking',
      '--disable-site-isolation-trials',
      '--disable-features=IsolateOrigins,site-per-process',
      '--host-resolver-rules=MAP * ~NOTFOUND',
      '--remote-debugging-pipe',
      `--user-data-dir=${profile}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] },
  );
  const pending = new Map();
  const listeners = new Map();
  let nextId = 0;
  let buffer = '';
  proc.stdio[4].setEncoding('utf8');
  proc.stdio[4].on('data', (chunk) => {
    buffer += chunk;
    const parts = buffer.split('\0');
    buffer = parts.pop();
    for (const part of parts) {
      const message = JSON.parse(part);
      if (message.id) {
        const { resolve, reject, method } = pending.get(message.id);
        pending.delete(message.id);
        if (message.error) reject(new Error(`${method}: ${message.error.message}`));
        else resolve(message.result);
      } else {
        listeners.get(message.sessionId)?.(message.method, message.params);
      }
    }
  });
  const exited = new Promise((resolve) => proc.on('exit', resolve));
  proc.on('exit', () => {
    for (const { reject, method } of pending.values()) reject(new Error(`${method}: Chrome exited`));
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, { resolve, reject, method });
      proc.stdio[3].write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
    });
  const close = async () => {
    proc.kill('SIGKILL');
    await exited;
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  };
  return { send, listeners, close };
}

async function until(probe) {
  const end = Date.now() + 10000;
  while (Date.now() < end) {
    if (await probe()) return true;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return false;
}

function respond(distDir, headersFile, request, seen) {
  const { url, method } = request;
  const reply = (status, type, body, extra = []) => ({
    responseCode: status,
    responseHeaders: [{ name: 'Content-Type', value: type }, ...extra],
    body: Buffer.from(body).toString('base64'),
  });
  const cors = [{ name: 'Access-Control-Allow-Origin', value: '*' }];
  const contentType = request.headers['Content-Type'] || request.headers['content-type'] || '';

  if (url === `${SITE}/api/waitlist` && method === 'POST') {
    seen.posts.push({ contentType, body: request.postData || '' });
    return reply(200, 'application/json', '{"ok":true}');
  }
  if (url.startsWith(`${SITE}/`)) {
    const relative = new URL(url).pathname.slice(1) || 'index.html';
    const file = path.join(distDir, relative);
    const found = relative !== '_headers' && fs.existsSync(file) && fs.statSync(file).isFile();
    const served = [...headersFor(headersFile, url)].map(([name, value]) => ({ name, value }));
    return found
      ? reply(200, TYPES[path.extname(file)] || 'application/octet-stream', fs.readFileSync(file), served)
      : reply(404, 'text/plain', 'Not found', served);
  }
  if (url === FRAMER) {
    return reply(200, TYPES['.html'], `<!doctype html><iframe src="${SITE}/"></iframe>`);
  }
  if (url === PLAUSIBLE_SCRIPT) {
    return reply(
      200,
      TYPES['.js'],
      `fetch('${PLAUSIBLE_EVENT}',{method:'POST',headers:{'Content-Type':'text/plain'},keepalive:true,body:'{}'});`,
    );
  }
  if (url === PLAUSIBLE_EVENT) {
    seen.events += 1;
    return reply(202, 'text/plain', 'ok', cors);
  }
  if (url.startsWith('https://fonts.googleapis.com/css2?')) {
    const face = `@font-face{font-family:'DM Sans';font-weight:100 900;src:url(${FONT_FILE}) format('woff2')}`;
    return reply(200, TYPES['.css'], face);
  }
  if (url === FONT_FILE) {
    seen.fonts += 1;
    return reply(200, 'font/woff2', 'stub', cors);
  }
  return null;
}

async function openPage(chrome, distDir, headersFile, seen) {
  const { targetId } = await chrome.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await chrome.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => chrome.send(method, params, sessionId);
  const page = { send, violations: new Set(), messages: [], loads: 0 };
  chrome.listeners.set(sessionId, (method, params) => {
    if (method === 'Fetch.requestPaused') {
      const response = respond(distDir, headersFile, params.request, seen);
      const answer = response
        ? send('Fetch.fulfillRequest', { requestId: params.requestId, ...response })
        : send('Fetch.failRequest', { requestId: params.requestId, errorReason: 'Failed' });
      answer.catch(() => {});
    }
    if (method === 'Runtime.bindingCalled') page.violations.add(params.payload);
    if (method === 'Log.entryAdded' && params.entry.text.includes('Content Security Policy')) {
      page.messages.push(params.entry.text);
    }
    if (method === 'Page.loadEventFired') page.loads += 1;
  });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Runtime.addBinding', { name: 'reportViolation' });
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source:
      "document.addEventListener('securitypolicyviolation', (e) => window.reportViolation(e.effectiveDirective + ' ' + e.blockedURI));",
  });
  await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
  page.evaluate = async (expression) =>
    (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value;
  page.open = async (url) => {
    const before = page.loads;
    await send('Page.navigate', { url });
    if (!(await until(() => page.loads > before))) throw new Error(`${url} did not finish loading`);
  };
  page.press = async (key, code, text) => {
    const base = { key, code: key, windowsVirtualKeyCode: code };
    await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...base, text });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
  };
  return page;
}

export async function visit(distDir, headersFile, email) {
  const chrome = launchChrome();
  try {
    const seen = { posts: [], events: 0, fonts: 0 };

    const framer = await openPage(chrome, distDir, headersFile, { posts: [], events: 0, fonts: 0 });
    await framer.open(FRAMER);
    const { frameTree } = await framer.send('Page.getFrameTree');
    const framed = frameTree.childFrames?.[0]?.frame;
    if (!framed) throw new Error('The framing page has no child frame');
    const frameBlocked = framed.unreachableUrl === `${SITE}/`;

    const page = await openPage(chrome, distDir, headersFile, seen);
    await page.open(`${SITE}/`);
    const plausible = await until(() => seen.events > 0);
    const fonts = await until(() => seen.fonts > 0);
    await page.evaluate(
      "[...document.querySelectorAll('label')].find((l) => l.textContent.trim() === 'Email address').control.focus()",
    );
    await page.send('Input.insertText', { text: email });
    await page.press('Tab', 9);
    const focused = await page.evaluate('document.activeElement.textContent.trim()');
    if (focused !== 'Subscribe') throw new Error(`Tab from the email field focused "${focused}"`);
    const buttonColor = await page.evaluate('getComputedStyle(document.activeElement).backgroundColor');
    await page.press('Enter', 13, '\r');
    const statusText = "document.querySelector('[role=status]').textContent";
    await until(async () => (await page.evaluate(statusText)) === SUCCESS);
    const status = await page.evaluate(statusText);
    const scripted = seen.posts.find((post) => post.contentType.includes('application/json'));

    await page.evaluate(`(() => {
      const input = document.querySelector('input[name="email"]');
      input.value = ${JSON.stringify(email)};
      HTMLFormElement.prototype.submit.call(input.form);
    })()`);
    const isNative = (post) => post.contentType.includes('application/x-www-form-urlencoded');
    await until(() => seen.posts.some(isNative) || [...page.violations].some((v) => v.startsWith('form-action ')));
    const native = seen.posts.find(isNative);

    const violations = [...page.violations].sort();
    return {
      frameBlocked,
      violations: violations.length > 0 ? violations : page.messages,
      status,
      scriptedEmail: scripted ? JSON.parse(scripted.body).email : null,
      nativeEmail: native ? new URLSearchParams(native.body).get('email') : null,
      plausible,
      fonts,
      buttonColor,
    };
  } finally {
    await chrome.close();
  }
}

async function observe(headersFile) {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-headers-dist-'));
  try {
    execFileSync(path.resolve('node_modules/.bin/astro'), ['build', '--outDir', outDir], {
      stdio: 'pipe',
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
    });
    const email = 'visitor@example.com';
    const report = await visit(outDir, path.resolve(headersFile), email);
    const checks = [
      ['frame blocked', report.frameBlocked],
      ['subscribed', report.status === SUCCESS && report.scriptedEmail === email],
      ['native post', report.nativeEmail === email],
      ['plausible event', report.plausible],
      ['font file', report.fonts],
      ['button colour', report.buttonColor === 'rgb(255, 208, 0)'],
    ];
    for (const [name, ok] of checks) console.log(`${name}: ${ok ? 'yes' : 'no'}`);
    console.log(`violations: ${report.violations.join(' | ') || 'none'}`);
    process.exitCode = checks.every(([, ok]) => ok) && report.violations.length === 0 ? 0 : 1;
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  observe(process.argv[2]);
}

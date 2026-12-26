import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { After, Given, Then, When } = require('@cucumber/cucumber');

const TEST_API_KEY = 're_test_secret_do_not_leak_987654';
const TEST_AUDIENCE_ID = 'aud_test_123456';

async function loadWaitlistHandler() {
  const target = path.resolve('functions/api/waitlist.ts');
  if (!fs.existsSync(target)) {
    return { error: 'Expected functions/api/waitlist.ts to exist' };
  }
  try {
    const url = `${pathToFileURL(target).href}?t=${Date.now()}-${Math.random()}`;
    const mod = await import(url);
    if (typeof mod.onRequestPost !== 'function') {
      return { error: 'Expected functions/api/waitlist.ts to export onRequestPost' };
    }
    return { handler: mod.onRequestPost };
  } catch (err) {
    return { error: `Failed to load functions/api/waitlist.ts: ${err?.message || String(err)}` };
  }
}

function findChromeBinary() {
  if (process.env.CHROME_BIN && fs.existsSync(process.env.CHROME_BIN)) {
    return process.env.CHROME_BIN;
  }
  const pathEntries = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const name of ['google-chrome', 'chromium', 'chromium-browser']) {
    for (const dir of pathEntries) {
      const candidate = path.join(dir, name);
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
  }
  throw new Error('No Chrome or Chromium binary found in CHROME_BIN or PATH');
}

function startStaticAndApiServer(distDir) {
  const controller = {
    mode: 'ok',
    holdJsonResponse: true,
    requests: [],
    onRequest: null,
    release: null,
  };

  const server = http.createServer((req, res) => {
    const urlPath = (req.url || '/').split('?')[0];
    if (req.method === 'POST' && urlPath === '/api/waitlist') {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        const record = {
          method: req.method,
          url: urlPath,
          contentType: req.headers['content-type'] || '',
          body,
        };
        controller.requests.push(record);
        const respond = () => {
          if (controller.mode === 'ok') {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true }));
          } else {
            res.writeHead(503, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'Waitlist service unavailable.' }));
          }
        };

        const isJson = record.contentType.toLowerCase().includes('application/json');
        if (controller.holdJsonResponse && isJson) {
          controller.release = respond;
        } else {
          respond();
        }
        if (controller.onRequest) {
          const cb = controller.onRequest;
          controller.onRequest = null;
          cb(record);
        }
      });
      return;
    }

    const relPath = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
    const target = path.resolve(distDir, relPath);
    if (!target.startsWith(path.resolve(distDir))) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(target).toLowerCase();
    const mime =
      ext === '.html'
        ? 'text/html; charset=utf-8'
        : ext === '.css'
          ? 'text/css; charset=utf-8'
          : ext === '.js' || ext === '.mjs'
            ? 'application/javascript; charset=utf-8'
            : ext === '.svg'
              ? 'image/svg+xml'
              : 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': mime });
    fs.createReadStream(target).pipe(res);
  });

  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${addr.port}`,
        controller,
      });
    });
  });
}

async function launchChromeCdp() {
  const chromeBin = findChromeBinary();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'supercoding-cdp-'));
  const proc = spawn(
    chromeBin,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  const browserWsUrl = await new Promise((resolve, reject) => {
    let buf = '';
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for Chrome DevTools endpoint. Stderr: ${buf}`));
    }, 15000);
    proc.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited early with code ${code}. Stderr: ${buf}`));
    });
    proc.stderr.on('data', (chunk) => {
      buf += chunk.toString();
      const match = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });
  });

  const listUrl = browserWsUrl.replace('ws://', 'http://').replace(/\/devtools\/.*/, '/json/list');
  const targets = await (await fetch(listUrl)).json();
  const pageTarget = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
  assert.ok(pageTarget, 'Expected a Chrome page target');

  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });

  let nextId = 1;
  const pending = new Map();
  const eventListeners = new Map();

  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) {
        reject(new Error(msg.error.message || JSON.stringify(msg.error)));
      } else {
        resolve(msg.result);
      }
      return;
    }
    if (msg.method && eventListeners.has(msg.method)) {
      for (const fn of eventListeners.get(msg.method)) {
        fn(msg.params || {});
      }
    }
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

  const onEvent = (method, fn) => {
    if (!eventListeners.has(method)) {
      eventListeners.set(method, new Set());
    }
    eventListeners.get(method).add(fn);
    return () => eventListeners.get(method)?.delete(fn);
  };

  const evalJs = async (expression) => {
    const res = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || JSON.stringify(res.exceptionDetails));
    }
    return res.result?.value;
  };

  const close = async () => {
    try {
      ws.close();
    } catch {
      // ignore
    }
    if (!proc.killed) {
      proc.kill('SIGKILL');
      await new Promise((resolve) => proc.once('exit', resolve));
    }
    fs.rmSync(userDataDir, { recursive: true, force: true });
  };

  return { send, onEvent, evalJs, close };
}

After(async function () {
  if (this.originalFetch) {
    globalThis.fetch = this.originalFetch;
    this.originalFetch = null;
  }
  if (this.chrome) {
    await this.chrome.close();
    this.chrome = null;
  }
  if (this.server) {
    this.server.closeAllConnections?.();
    await new Promise((resolve) => this.server.close(resolve));
    this.server = null;
  }
});

Given('supercoding-resend-waitlist-api: a stubbed fetch environment with configured Resend credentials', function () {
  this.originalFetch = globalThis.fetch;
  this.fetchCalls = [];
  this.env = {
    RESEND_API_KEY: TEST_API_KEY,
    RESEND_AUDIENCE_ID: TEST_AUDIENCE_ID,
  };
  globalThis.fetch = async (input, init = {}) => {
    this.fetchCalls.push({
      url: typeof input === 'string' ? input : input.url,
      method: init.method || (typeof input === 'object' && input.method) || 'GET',
      headers: Object.fromEntries(new Headers(init.headers).entries()),
      body: init.body,
    });
    return new Response(JSON.stringify({ id: 'contact_123' }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  };
});

Given('supercoding-resend-waitlist-api: a stubbed fetch environment without Resend credentials', function () {
  this.originalFetch = globalThis.fetch;
  this.fetchCalls = [];
  globalThis.fetch = async (input, init = {}) => {
    this.fetchCalls.push({ url: String(input), init });
    return new Response(JSON.stringify({ id: 'unexpected' }), { status: 200 });
  };
});

Given(
  'supercoding-resend-waitlist-api: a stubbed fetch environment that simulates upstream failure and network error',
  function () {
    this.originalFetch = globalThis.fetch;
    this.fetchCalls = [];
    this.env = {
      RESEND_API_KEY: TEST_API_KEY,
      RESEND_AUDIENCE_ID: TEST_AUDIENCE_ID,
    };
  }
);

Given('supercoding-resend-waitlist-api: the repository root is ready for inspection', function () {
  this.repoRoot = path.resolve('.');
});

Given(
  'supercoding-resend-waitlist-api: the Astro site is built and served over HTTP with a controllable waitlist API',
  async function () {
    const distDir = path.resolve('dist');
    fs.rmSync(distDir, { recursive: true, force: true });
    execFileSync(path.resolve('node_modules/.bin/astro'), ['build'], {
      stdio: 'pipe',
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
    });
    this.distDir = distDir;
    const started = await startStaticAndApiServer(distDir);
    this.server = started.server;
    this.baseUrl = started.baseUrl;
    this.apiController = started.controller;
  }
);

When(
  'supercoding-resend-waitlist-api: valid emails are posted as JSON, URL-encoded form, and multipart form data',
  async function () {
    const loaded = await loadWaitlistHandler();
    if (loaded.error) {
      this.loadError = loaded.error;
      return;
    }

    const formData = new FormData();
    formData.set('email', '  multipart@example.com  ');

    const cases = [
      {
        label: 'json',
        expectedEmail: 'json@example.com',
        request: new Request('https://supercoding.org/api/waitlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: '  json@example.com  ' }),
        }),
      },
      {
        label: 'urlencoded',
        expectedEmail: 'form@example.com',
        request: new Request('https://supercoding.org/api/waitlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ email: '  form@example.com  ' }).toString(),
        }),
      },
      {
        label: 'multipart',
        expectedEmail: 'multipart@example.com',
        request: new Request('https://supercoding.org/api/waitlist', {
          method: 'POST',
          body: formData,
        }),
      },
    ];

    this.validResults = [];
    for (const item of cases) {
      const beforeCount = this.fetchCalls.length;
      const response = await loaded.handler({ request: item.request, env: this.env });
      const text = await response.text();
      let json = null;
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
      this.validResults.push({
        label: item.label,
        expectedEmail: item.expectedEmail,
        status: response.status,
        text,
        json,
        fetchCalls: this.fetchCalls.slice(beforeCount),
      });
    }
  }
);

Then(
  'supercoding-resend-waitlist-api: every valid submission returns HTTP 200 with ok true and posts the trimmed email to the Resend contacts endpoint',
  function () {
    assert.ok(!this.loadError, this.loadError);
    assert.strictEqual(this.validResults.length, 3);
    for (const result of this.validResults) {
      assert.strictEqual(
        result.status,
        200,
        `Expected ${result.label} submission to return HTTP 200, got ${result.status}: ${result.text}`
      );
      assert.deepStrictEqual(
        result.json,
        { ok: true },
        `Expected ${result.label} submission JSON body { ok: true }, got ${result.text}`
      );
      assert.strictEqual(
        result.fetchCalls.length,
        1,
        `Expected ${result.label} submission to call fetch once, got ${result.fetchCalls.length}`
      );
      const call = result.fetchCalls[0];
      assert.strictEqual(
        call.url,
        `https://api.resend.com/audiences/${TEST_AUDIENCE_ID}/contacts`,
        `Expected ${result.label} submission to target Resend contacts URL`
      );
      assert.strictEqual(call.method.toUpperCase(), 'POST');
      assert.strictEqual(call.headers['authorization'], `Bearer ${TEST_API_KEY}`);
      assert.ok(
        (call.headers['content-type'] || '').toLowerCase().includes('application/json'),
        `Expected Resend request Content-Type application/json, got ${call.headers['content-type']}`
      );
      assert.deepStrictEqual(JSON.parse(call.body), { email: result.expectedEmail });
    }
  }
);

When('supercoding-resend-waitlist-api: missing, blank, and malformed email requests are posted', async function () {
  const loaded = await loadWaitlistHandler();
  if (loaded.error) {
    this.loadError = loaded.error;
    return;
  }

  const cases = [
    {
      label: 'missing-json-email',
      request: new Request('https://supercoding.org/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      }),
    },
    {
      label: 'blank-email',
      request: new Request('https://supercoding.org/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: '   ' }),
      }),
    },
    {
      label: 'malformed-email',
      request: new Request('https://supercoding.org/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'not-an-email' }),
      }),
    },
    {
      label: 'malformed-json',
      request: new Request('https://supercoding.org/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{invalid-json',
      }),
    },
    {
      label: 'missing-form-email',
      request: new Request('https://supercoding.org/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: '',
      }),
    },
  ];

  this.invalidResults = [];
  for (const item of cases) {
    const response = await loaded.handler({ request: item.request, env: this.env });
    const text = await response.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    this.invalidResults.push({ label: item.label, status: response.status, text, json });
  }
});

Then(
  'supercoding-resend-waitlist-api: every invalid submission returns HTTP 400 with ok false and an error message without calling fetch',
  function () {
    assert.ok(!this.loadError, this.loadError);
    assert.strictEqual(
      this.fetchCalls.length,
      0,
      `Expected invalid email requests not to call fetch, got ${this.fetchCalls.length} calls`
    );
    for (const result of this.invalidResults) {
      assert.strictEqual(
        result.status,
        400,
        `Expected ${result.label} to return HTTP 400, got ${result.status}: ${result.text}`
      );
      assert.ok(result.json && result.json.ok === false, `Expected ${result.label} to return ok: false`);
      assert.ok(
        typeof result.json.error === 'string' && result.json.error.trim().length > 0,
        `Expected ${result.label} to include a non-empty error message`
      );
    }
  }
);

When(
  'supercoding-resend-waitlist-api: a valid email is posted with missing or blank Resend environment variables',
  async function () {
    const loaded = await loadWaitlistHandler();
    if (loaded.error) {
      this.loadError = loaded.error;
      return;
    }

    const envs = [
      { label: 'empty-env', env: {} },
      { label: 'blank-api-key', env: { RESEND_API_KEY: '   ', RESEND_AUDIENCE_ID: TEST_AUDIENCE_ID } },
      { label: 'blank-audience-id', env: { RESEND_API_KEY: TEST_API_KEY, RESEND_AUDIENCE_ID: '' } },
    ];

    this.unconfiguredResults = [];
    for (const item of envs) {
      const request = new Request('https://supercoding.org/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'engineer@example.com' }),
      });
      const response = await loaded.handler({ request, env: item.env });
      const text = await response.text();
      let json = null;
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
      this.unconfiguredResults.push({ label: item.label, status: response.status, text, json });
    }
  }
);

Then(
  'supercoding-resend-waitlist-api: each unconfigured submission returns HTTP 503 with ok false and an error message without calling fetch',
  function () {
    assert.ok(!this.loadError, this.loadError);
    assert.strictEqual(
      this.fetchCalls.length,
      0,
      `Expected missing-config requests not to call fetch, got ${this.fetchCalls.length} calls`
    );
    for (const result of this.unconfiguredResults) {
      assert.strictEqual(
        result.status,
        503,
        `Expected ${result.label} to return HTTP 503, got ${result.status}: ${result.text}`
      );
      assert.ok(result.json && result.json.ok === false, `Expected ${result.label} to return ok: false`);
      assert.ok(
        typeof result.json.error === 'string' && result.json.error.trim().length > 0,
        `Expected ${result.label} to include a non-empty error message`
      );
    }
  }
);

When(
  'supercoding-resend-waitlist-api: a valid email is posted during an upstream error and a network failure',
  async function () {
    const loaded = await loadWaitlistHandler();
    if (loaded.error) {
      this.loadError = loaded.error;
      return;
    }

    this.failureResults = [];

    globalThis.fetch = async () =>
      new Response(JSON.stringify({ message: `Upstream error for key ${TEST_API_KEY}` }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    const req1 = new Request('https://supercoding.org/api/waitlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'engineer@example.com' }),
    });
    const res1 = await loaded.handler({ request: req1, env: this.env });
    const text1 = await res1.text();
    let json1 = null;
    try {
      json1 = JSON.parse(text1);
    } catch {
      json1 = null;
    }
    this.failureResults.push({ label: 'upstream-500', status: res1.status, text: text1, json: json1 });

    globalThis.fetch = async () => {
      throw new Error(`connect ECONNREFUSED using ${TEST_API_KEY}`);
    };
    const req2 = new Request('https://supercoding.org/api/waitlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'engineer@example.com' }),
    });
    const res2 = await loaded.handler({ request: req2, env: this.env });
    const text2 = await res2.text();
    let json2 = null;
    try {
      json2 = JSON.parse(text2);
    } catch {
      json2 = null;
    }
    this.failureResults.push({ label: 'network-error', status: res2.status, text: text2, json: json2 });
  }
);

Then(
  'supercoding-resend-waitlist-api: each failure returns a clean JSON error with ok false and never leaks the API key',
  function () {
    assert.ok(!this.loadError, this.loadError);
    assert.strictEqual(this.failureResults.length, 2);
    for (const result of this.failureResults) {
      assert.ok(
        result.status >= 400,
        `Expected ${result.label} to return an error HTTP status, got ${result.status}`
      );
      assert.ok(result.json && result.json.ok === false, `Expected ${result.label} to return ok: false`);
      assert.ok(
        typeof result.json.error === 'string' && result.json.error.trim().length > 0,
        `Expected ${result.label} to return a non-empty error string`
      );
      assert.ok(
        !result.text.includes(TEST_API_KEY),
        `Expected ${result.label} response not to leak RESEND_API_KEY`
      );
    }
  }
);

Then(
  'supercoding-resend-waitlist-api: the environment template documents RESEND_API_KEY and RESEND_AUDIENCE_ID without real secrets',
  function () {
    const envPath = path.join(this.repoRoot, '.env.example');
    assert.ok(fs.existsSync(envPath), 'Expected .env.example to exist at repository root');
    const content = fs.readFileSync(envPath, 'utf8');
    const entries = new Map();
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq > 0) {
        entries.set(line.slice(0, eq).trim(), line.slice(eq + 1).trim());
      }
    }
    assert.ok(entries.has('RESEND_API_KEY'), 'Expected .env.example to list RESEND_API_KEY=');
    assert.ok(entries.has('RESEND_AUDIENCE_ID'), 'Expected .env.example to list RESEND_AUDIENCE_ID=');

    const keyVal = entries.get('RESEND_API_KEY');
    const audVal = entries.get('RESEND_AUDIENCE_ID');
    assert.ok(
      !/^re_[a-zA-Z0-9_-]{8,}$/.test(keyVal),
      'Expected .env.example RESEND_API_KEY not to contain a real Resend key'
    );
    assert.ok(
      keyVal === '' || /your|placeholder|example|replace|<.*>/i.test(keyVal),
      `Expected .env.example RESEND_API_KEY to be empty or a placeholder, got "${keyVal}"`
    );
    assert.ok(
      audVal === '' || /your|placeholder|example|replace|<.*>/i.test(audVal),
      `Expected .env.example RESEND_AUDIENCE_ID to be empty or a placeholder, got "${audVal}"`
    );
  }
);

When(
  'supercoding-resend-waitlist-api: a visitor submits the waitlist form from the landing page for both success and error responses',
  async function () {
    this.chrome = await launchChromeCdp();
    const { send, onEvent, evalJs } = this.chrome;
    await send('Page.enable');

    const loadDone = new Promise((resolve) => {
      const off = onEvent('Page.loadEventFired', () => {
        off();
        resolve();
      });
    });
    await send('Page.navigate', { url: `${this.baseUrl}/` });
    await loadDone;

    await evalJs('window.__waitlistNoReload = "alive"');

    const runSubmission = async (mode, email) => {
      this.apiController.mode = mode;
      this.apiController.release = null;
      let navigated = false;
      const offNav = onEvent('Page.frameNavigated', () => {
        navigated = true;
      });

      const requestPromise = new Promise((resolve) => {
        this.apiController.onRequest = resolve;
      });

      const triggerPromise = evalJs(`(() => {
        const input = document.querySelector('#waitlist-email');
        const btn = document.querySelector('#waitlist-form button[type="submit"]');
        if (!input || !btn) return { missing: true };
        input.value = ${JSON.stringify(email)};
        btn.click();
        return { missing: false };
      })()`).catch(() => ({ navigatedDuringTrigger: true }));

      const req = await Promise.race([
        requestPromise,
        new Promise((resolve) => setTimeout(() => resolve(null), 5000)),
      ]);
      await triggerPromise;

      if (!req || navigated || !req.contentType.toLowerCase().includes('application/json')) {
        if (this.apiController.release) {
          this.apiController.release();
          this.apiController.release = null;
        }
        offNav();
        return {
          mode,
          reloaded: true,
          request: req,
          disabledInFlight: false,
          disabledAfter: false,
          statusText: '',
        };
      }

      const disabledInFlight = await evalJs(
        `Boolean(document.querySelector('#waitlist-form button[type="submit"]')?.disabled)`
      ).catch(() => false);

      if (this.apiController.release) {
        this.apiController.release();
        this.apiController.release = null;
      }

      const finalState = await evalJs(`(async () => {
        const btn = document.querySelector('#waitlist-form button[type="submit"]');
        const status = document.querySelector('[role="status"]');
        const deadline = Date.now() + 5000;
        while (Date.now() < deadline) {
          const text = (status?.textContent || '').trim();
          if (btn && !btn.disabled && text.length > 0) {
            return {
              marker: window.__waitlistNoReload,
              disabledAfter: btn.disabled,
              statusText: text,
            };
          }
          await new Promise((r) => setTimeout(r, 25));
        }
        return {
          marker: window.__waitlistNoReload,
          disabledAfter: Boolean(btn?.disabled),
          statusText: (status?.textContent || '').trim(),
        };
      })()`).catch(() => ({ marker: null, disabledAfter: true, statusText: '' }));

      offNav();
      return {
        mode,
        reloaded: navigated || finalState.marker !== 'alive',
        request: req,
        disabledInFlight,
        disabledAfter: finalState.disabledAfter,
        statusText: finalState.statusText,
      };
    };

    const successRun = await runSubmission('ok', 'engineer@example.com');
    let errorRun = null;
    if (!successRun.reloaded) {
      errorRun = await runSubmission('error', 'retry@example.com');
    }
    this.browserRuns = { successRun, errorRun };
  }
);

Then(
  'supercoding-resend-waitlist-api: the form posts JSON without reloading, disables the button while in flight, updates the status region with clean copy, and re-enables the button',
  function () {
    const sourceAstro = fs.readFileSync(path.resolve('src/pages/index.astro'), 'utf8');
    const builtHtml = fs.readFileSync(path.join(this.distDir, 'index.html'), 'utf8');
    assert.ok(
      sourceAstro.includes('<script') && sourceAstro.includes('/api/waitlist'),
      'Expected src/pages/index.astro to include client-side waitlist script'
    );
    assert.ok(
      builtHtml.includes('<script') && builtHtml.includes('/api/waitlist'),
      'Expected dist/index.html to include built waitlist submission script'
    );

    const { successRun, errorRun } = this.browserRuns;
    assert.ok(successRun && !successRun.reloaded, 'Expected waitlist form submission not to reload the page');
    assert.ok(successRun.request, 'Expected waitlist form to send POST /api/waitlist');
    assert.ok(
      successRun.request.contentType.toLowerCase().includes('application/json'),
      `Expected form submission Content-Type application/json, got ${successRun.request.contentType}`
    );
    assert.deepStrictEqual(JSON.parse(successRun.request.body), { email: 'engineer@example.com' });
    assert.strictEqual(successRun.disabledInFlight, true, 'Expected submit button to be disabled while in flight');
    assert.strictEqual(successRun.disabledAfter, false, 'Expected submit button to be re-enabled after success');
    assert.ok(successRun.statusText.length > 0, 'Expected role="status" to show success copy');
    assert.ok(!successRun.statusText.includes('\u2014'), 'Expected success copy to contain zero em dashes');
    assert.ok(!successRun.statusText.includes('!'), 'Expected success copy to contain zero exclamation marks');

    assert.ok(errorRun && !errorRun.reloaded, 'Expected error submission not to reload the page');
    assert.strictEqual(errorRun.disabledInFlight, true, 'Expected submit button to be disabled while error request is in flight');
    assert.strictEqual(errorRun.disabledAfter, false, 'Expected submit button to be re-enabled after error');
    assert.ok(errorRun.statusText.length > 0, 'Expected role="status" to show error copy');
    assert.notStrictEqual(
      errorRun.statusText,
      successRun.statusText,
      'Expected error status copy to differ from success copy'
    );
    assert.ok(!errorRun.statusText.includes('\u2014'), 'Expected error copy to contain zero em dashes');
    assert.ok(!errorRun.statusText.includes('!'), 'Expected error copy to contain zero exclamation marks');
  }
);

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };

const server = http.createServer((request, response) => {
  let pathname = new URL(request.url, 'http://127.0.0.1').pathname;
  if (pathname.endsWith('/')) pathname += 'index.html';
  const target = path.join(distDir, pathname);
  if (!target.startsWith(distDir + path.sep) || !fs.existsSync(target) || !fs.statSync(target).isFile()) {
    response.writeHead(404);
    response.end('Not found');
    return;
  }
  response.writeHead(200, { 'Content-Type': types[path.extname(target)] || 'application/octet-stream' });
  response.end(fs.readFileSync(target));
});

function findChrome() {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
  for (const name of ['google-chrome', 'chromium', 'chromium-browser', 'google-chrome-stable']) {
    for (const dir of (process.env.PATH || '').split(path.delimiter)) {
      const candidate = path.join(dir, name);
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  throw new Error('No Chrome or Chromium found on PATH and CHROME_BIN is not set');
}

function connect(chrome) {
  let nextId = 0;
  let buffered = '';
  const pending = new Map();
  chrome.stdio[4].setEncoding('utf8');
  chrome.stdio[4].on('data', (chunk) => {
    buffered += chunk;
    const parts = buffered.split('\0');
    buffered = parts.pop();
    for (const part of parts) {
      const message = JSON.parse(part);
      const waiter = pending.get(message.id);
      if (!waiter) continue;
      pending.delete(message.id);
      if (message.error) waiter.reject(new Error(message.error.message));
      else waiter.resolve(message.result);
    }
  });
  chrome.on('exit', (code) => {
    for (const waiter of pending.values()) waiter.reject(new Error(`Chrome exited with ${code}`));
  });
  return (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      nextId += 1;
      pending.set(nextId, { resolve, reject });
      chrome.stdio[3].write(`${JSON.stringify({ id: nextId, method, params, sessionId })}\0`);
    });
}

function describePage() {
  const computed = [
    'display', 'flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'row-gap', 'column-gap',
    'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'border-top-width', 'border-bottom-width',
    'border-top-color', 'border-bottom-color', 'border-top-left-radius', 'background-color', 'color',
    'font-family', 'font-size', 'font-weight', 'letter-spacing', 'text-decoration-line', 'max-width', 'min-height',
  ];
  const snapshot = (start) =>
    start
      ? [start, ...start.querySelectorAll('*')].map((element) => ({
          tag: element.localName,
          text: [...element.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim(),
          href: element.localName === 'a' ? element.href : null,
          image: element.localName === 'img' ? [element.getAttribute('src'), element.alt, element.width, element.height] : null,
          style: Object.fromEntries(computed.map((name) => [name, getComputedStyle(element).getPropertyValue(name)])),
        }))
      : null;
  const footer = document.querySelector('footer');
  const tokens = [];
  if (footer) {
    const walker = document.createTreeWalker(footer, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      tokens.push(...walker.currentNode.textContent.split(/(·|\/)/).map((part) => part.trim()).filter(Boolean));
    }
  }
  const header = document.querySelector('header');
  const result = {
    path: location.pathname,
    title: document.title,
    canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null,
    headings: [...document.querySelectorAll('h1')].map((h) => h.innerText.trim()),
    header: snapshot(header),
    footer: snapshot(footer),
    footerTokens: tokens,
    privacyLinks: footer
      ? [...footer.querySelectorAll('a')].filter((a) => a.innerText.trim() === 'Privacy').map((a) => a.getAttribute('href'))
      : [],
  };
  for (const element of [header, footer]) if (element) element.style.display = 'none';
  result.copy = document.body.innerText.split('\n').map((line) => line.trim()).filter(Boolean);
  for (const element of [header, footer]) if (element) element.style.display = '';
  return result;
}

function inspectFiles(privacyHtml, sitemapXml) {
  let punctuation = null;
  if (privacyHtml !== null) {
    const parsed = new DOMParser().parseFromString(privacyHtml, 'text/html');
    const source = [...parsed.childNodes]
      .filter((node) => node.nodeType !== Node.DOCUMENT_TYPE_NODE)
      .map((node) => (node.nodeType === Node.COMMENT_NODE ? `<!--${node.data}-->` : node.outerHTML))
      .join('');
    punctuation = { emDashes: source.split('\u2014').length - 1, exclamationMarks: source.split('!').length - 1 };
  }
  const sitemap = new DOMParser().parseFromString(sitemapXml, 'application/xml');
  return {
    punctuation,
    sitemapValid: sitemap.getElementsByTagName('parsererror').length === 0,
    sitemapLocations: [...sitemap.getElementsByTagName('loc')].map((loc) => loc.textContent.trim()),
  };
}

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-privacy-chrome-'));
let chrome;
try {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  chrome = spawn(
    findChrome(),
    [
      '--headless=new', '--no-sandbox', '--disable-gpu', '--no-first-run', '--hide-scrollbars',
      '--window-size=1280,800', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
      `--user-data-dir=${profile}`, '--remote-debugging-pipe', 'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] },
  );
  const send = connect(chrome);
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true }, sessionId);
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
    return result.value;
  };
  const waitFor = async (expression) => {
    for (let attempt = 0; attempt < 200; attempt += 1) {
      try {
        if (await evaluate(expression)) return true;
      } catch (error) {
        if (!/context|navigat/i.test(error.message)) throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    return false;
  };
  const press = async (key, keyCode, text) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: keyCode, text }, sessionId);
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: keyCode }, sessionId);
  };

  await send('Page.navigate', { url: `${origin}/` }, sessionId);
  if (!(await waitFor('location.pathname === "/" && document.readyState === "complete"'))) {
    throw new Error('The home page did not load');
  }
  const home = await evaluate(`(${describePage})()`);

  let privacy = null;
  let journey = 'the home footer has no link named Privacy';
  const target = '[...document.querySelectorAll("footer a")].find((a) => a.innerText.trim() === "Privacy")';
  if (await evaluate(`Boolean(${target})`)) {
    let focused = false;
    for (let presses = 0; presses < 100 && !focused; presses += 1) {
      await press('Tab', 9);
      focused = await evaluate(`document.activeElement === ${target}`);
    }
    if (!focused) {
      journey = 'the footer Privacy link cannot be reached with the Tab key';
    } else {
      await press('Enter', 13, '\r');
      if (await waitFor('location.pathname === "/privacy/" && document.readyState === "complete" && Boolean(document.querySelector("h1"))')) {
        journey = 'reached';
        privacy = await evaluate(`(${describePage})()`);
      } else {
        journey = `Enter on the footer Privacy link did not show a page with a heading at /privacy/ (now at ${await evaluate('location.pathname')})`;
      }
    }
  }

  const privacyFile = path.join(distDir, 'privacy', 'index.html');
  const files = await evaluate(
    `(${inspectFiles})(${JSON.stringify(fs.existsSync(privacyFile) ? fs.readFileSync(privacyFile, 'utf8') : null)}, ${JSON.stringify(
      fs.readFileSync(path.join(root, 'public', 'sitemap.xml'), 'utf8'),
    )})`,
  );
  process.stdout.write(JSON.stringify({ journey, home, privacy, ...files }));
} finally {
  if (chrome && chrome.exitCode === null) {
    const exited = new Promise((resolve) => chrome.once('exit', resolve));
    chrome.kill('SIGKILL');
    await exited;
  }
  server.closeAllConnections();
  server.close();
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}

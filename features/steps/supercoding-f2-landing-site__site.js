import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { After, Given, Then } = require('@cucumber/cucumber');

const EXPECTED_SVGS = {
  '/mark-yellow.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" role="img" aria-label="Super Coding mark">
  <rect width="64" height="64" rx="6" fill="#FFD000"/>
  <path d="M8 8H56L49 14L56 20H22V26H56V56H8L15 50L8 44H42V38H8Z" fill="#111111"/>
</svg>`,
  '/mark-dark.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" role="img" aria-label="Super Coding mark dark">
  <rect width="64" height="64" rx="6" fill="#111111"/>
  <path d="M8 8H56L49 14L56 20H22V26H56V56H8L15 50L8 44H42V38H8Z" fill="#FFD000"/>
</svg>`,
  '/favicon.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" role="img" aria-label="Super Coding favicon">
  <rect width="16" height="16" rx="2" fill="#FFD000"/>
  <path d="M2 1H15L13 3L15 5H6V7H14V15H1L3 13L1 11H10V9H2Z" fill="#111111"/>
</svg>`,
};

let builtOnce = false;

function ensureBuilt(distDir) {
  if (builtOnce && fs.existsSync(path.join(distDir, 'index.html'))) {
    return;
  }
  fs.rmSync(distDir, { recursive: true, force: true });
  execFileSync(path.resolve('node_modules/.bin/astro'), ['build'], {
    stdio: 'pipe',
    env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
  });
  builtOnce = true;
}

function collectCssRelativePaths(rootDir, currentDir = rootDir) {
  const results = [];
  if (!fs.existsSync(currentDir)) return results;
  for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
    const full = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectCssRelativePaths(rootDir, full));
    } else if (entry.isFile() && entry.name.endsWith('.css')) {
      results.push('/' + path.relative(rootDir, full).split(path.sep).join('/'));
    }
  }
  return results;
}

function startStaticServer(distDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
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
      res.writeHead(200);
      fs.createReadStream(target).pipe(res);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function hasHexColor(text, hex6) {
  const lower = text.toLowerCase();
  const full = hex6.toLowerCase();
  if (lower.includes(full)) return true;
  if (full.length === 7 && full[1] === full[2] && full[3] === full[4] && full[5] === full[6]) {
    const shortHex = `#${full[1]}${full[3]}${full[5]}`;
    return new RegExp(`${shortHex}(?![0-9a-f])`, 'i').test(lower);
  }
  return false;
}

function extractSection(html, openTag, closeTag) {
  const lower = html.toLowerCase();
  const start = lower.indexOf(openTag);
  const end = lower.indexOf(closeTag, start >= 0 ? start : 0);
  if (start < 0 || end < 0) return '';
  return html.slice(start, end + closeTag.length);
}

function stripNonVisibleBodyBlocks(bodyHtml) {
  let out = bodyHtml;
  for (const [open, close] of [
    ['<!--', '-->'],
    ['<style', '</style>'],
    ['<script', '</script>'],
  ]) {
    while (true) {
      const lower = out.toLowerCase();
      const start = lower.indexOf(open);
      if (start < 0) break;
      const end = lower.indexOf(close, start + open.length);
      if (end < 0) break;
      out = out.slice(0, start) + out.slice(end + close.length);
    }
  }
  return out;
}

After(async function () {
  if (this.server) {
    await new Promise((resolve) => this.server.close(resolve));
    this.server = null;
  }
});

Given('supercoding-f2-landing-site: the Astro project is built and served over HTTP', async function () {
  const distDir = path.resolve('dist');
  ensureBuilt(distDir);
  const { server, baseUrl } = await startStaticServer(distDir);
  this.distDir = distDir;
  this.server = server;
  this.baseUrl = baseUrl;
  const res = await fetch(`${baseUrl}/`);
  assert.strictEqual(res.status, 200, 'Expected GET / to return HTTP 200');
  this.indexHtml = await res.text();
});

Then(
  'supercoding-f2-landing-site: the landing page contains the tagline, YouTube link, and footer without starter markup',
  function () {
    const html = this.indexHtml;
    assert.ok(
      html.includes('Vibe coding, matured. Software engineering, upgraded.'),
      'Expected dist/index.html to contain the locked tagline'
    );
    assert.ok(
      html.includes('https://www.youtube.com/@supercodingorg'),
      'Expected dist/index.html to link to https://www.youtube.com/@supercodingorg'
    );
    assert.ok(
      html.includes('@supercodingorg'),
      'Expected dist/index.html to reference @supercodingorg'
    );
    assert.ok(
      html.includes('Optimum Tech, LLC'),
      'Expected dist/index.html footer to include Optimum Tech, LLC'
    );
    assert.ok(
      html.includes('almir@optimum.ba'),
      'Expected dist/index.html footer to include almir@optimum.ba'
    );
    assert.ok(
      !html.includes('Astro Basics'),
      'Expected dist/index.html not to contain starter title Astro Basics'
    );
    const body = extractSection(html, '<body', '</body>');
    assert.ok(body.length > 0, 'Expected dist/index.html to contain a <body> element');
    const visibleBody = stripNonVisibleBodyBlocks(body);
    assert.ok(!visibleBody.includes('\u2014'), 'Expected body copy to contain zero em dashes');
    assert.ok(!visibleBody.includes('!'), 'Expected body copy to contain zero exclamation marks');
  }
);

Then('supercoding-f2-landing-site: the landing page includes the waitlist form and status region', function () {
  const body = extractSection(this.indexHtml, '<body', '</body>');
  const form = extractSection(body, '<form', '</form>');
  assert.ok(form.length > 0, 'Expected landing page to include a <form> element');
  assert.ok(
    form.includes('action="/api/waitlist"'),
    'Expected waitlist form to post to action="/api/waitlist"'
  );
  assert.ok(
    form.toLowerCase().includes('method="post"'),
    'Expected waitlist form to use method="post"'
  );
  assert.ok(
    form.includes('id="waitlist-form"'),
    'Expected waitlist form to have id="waitlist-form"'
  );
  assert.ok(form.includes('type="email"'), 'Expected waitlist form to include type="email" input');
  assert.ok(form.includes('name="email"'), 'Expected waitlist form to include name="email" input');
  assert.ok(form.includes('required'), 'Expected waitlist email input to be required');
  assert.ok(
    body.includes('role="status"'),
    'Expected landing page to include an inline role="status" region'
  );
});

Then(
  'supercoding-f2-landing-site: the landing page head includes canonical, Open Graph, and favicon metadata',
  function () {
    const head = extractSection(this.indexHtml, '<head', '</head>');
    assert.ok(head.length > 0, 'Expected dist/index.html to contain a <head> element');
    assert.ok(head.includes('rel="canonical"'), 'Expected <head> to contain a canonical link');
    assert.ok(
      head.includes('https://supercoding.org/'),
      'Expected <head> to reference https://supercoding.org/'
    );
    assert.ok(head.includes('property="og:title"'), 'Expected <head> to include og:title');
    assert.ok(
      head.includes('property="og:description"'),
      'Expected <head> to include og:description'
    );
    assert.ok(head.includes('property="og:url"'), 'Expected <head> to include og:url');
    assert.ok(
      head.includes('rel="icon"') && head.includes('/favicon.svg'),
      'Expected <head> to link /favicon.svg as icon'
    );
  }
);

Then('supercoding-f2-landing-site: the built styles define the locked F2 tokens and fonts', async function () {
  const cssPaths = collectCssRelativePaths(this.distDir);
  const parts = [this.indexHtml];
  for (const cssPath of cssPaths) {
    const res = await fetch(`${this.baseUrl}${cssPath}`);
    assert.strictEqual(res.status, 200, `Expected GET ${cssPath} to return HTTP 200`);
    parts.push(await res.text());
  }
  this.combinedStyles = parts.join('\n');

  for (const hex of ['#FFD000', '#7A5800', '#F6F5F0', '#111111']) {
    assert.ok(
      hasHexColor(this.combinedStyles, hex),
      `Expected built HTML or CSS to define color ${hex}`
    );
  }
  for (const token of [
    '--sc-bg',
    '--sc-surface',
    '--sc-border',
    '--sc-ink',
    '--sc-muted',
    '--sc-bg-dark',
    '--sc-surface-dark',
    '--sc-border-dark',
    '--sc-ink-dark',
    '--sc-muted-dark',
    '--sc-yellow',
    '--sc-ochre',
  ]) {
    assert.ok(
      this.combinedStyles.includes(token),
      `Expected built HTML or CSS to define token ${token}`
    );
  }
  for (const font of ['Bricolage Grotesque', 'DM Sans', 'DM Mono']) {
    assert.ok(
      this.combinedStyles.includes(font),
      `Expected built HTML or CSS to reference font ${font}`
    );
  }
});

Then('supercoding-f2-landing-site: the built styles exclude Kogen colors and fonts', async function () {
  if (!this.combinedStyles) {
    const cssPaths = collectCssRelativePaths(this.distDir);
    const parts = [this.indexHtml];
    for (const cssPath of cssPaths) {
      const res = await fetch(`${this.baseUrl}${cssPath}`);
      parts.push(await res.text());
    }
    this.combinedStyles = parts.join('\n');
  }
  const lower = this.combinedStyles.toLowerCase();
  for (const forbidden of ['#cf4519', '#2454d6', 'ibm plex sans']) {
    assert.ok(
      !lower.includes(forbidden),
      `Expected built HTML and CSS not to contain forbidden Kogen token ${forbidden}`
    );
  }
});

Then('supercoding-f2-landing-site: the locked Swallowtail S SVG assets are served verbatim', async function () {
  for (const [assetPath, expectedSvg] of Object.entries(EXPECTED_SVGS)) {
    const res = await fetch(`${this.baseUrl}${assetPath}`);
    assert.strictEqual(res.status, 200, `Expected GET ${assetPath} to return HTTP 200`);
    const actual = (await res.text()).trim();
    assert.strictEqual(actual, expectedSvg.trim(), `Expected ${assetPath} to match locked SVG`);
  }
});

Then(
  'supercoding-f2-landing-site: the static discovery files are served and reference {string}',
  async function (expectedOrigin) {
    const robotsRes = await fetch(`${this.baseUrl}/robots.txt`);
    assert.strictEqual(robotsRes.status, 200, 'Expected GET /robots.txt to return HTTP 200');
    const robots = (await robotsRes.text()).trim();
    assert.ok(robots.length > 0, 'Expected robots.txt to be non-empty');
    assert.ok(robots.includes(expectedOrigin), `Expected robots.txt to reference ${expectedOrigin}`);
    assert.ok(
      robots.includes('https://supercoding.org/sitemap.xml'),
      'Expected robots.txt to point to https://supercoding.org/sitemap.xml'
    );
    assert.ok(
      robots.includes('User-agent: *') && robots.includes('Allow: /'),
      'Expected robots.txt to allow all crawlers'
    );

    const sitemapRes = await fetch(`${this.baseUrl}/sitemap.xml`);
    assert.strictEqual(sitemapRes.status, 200, 'Expected GET /sitemap.xml to return HTTP 200');
    const sitemap = (await sitemapRes.text()).trim();
    assert.ok(sitemap.length > 0, 'Expected sitemap.xml to be non-empty');
    assert.ok(
      sitemap.includes(expectedOrigin),
      `Expected sitemap.xml to reference ${expectedOrigin}`
    );
    assert.ok(
      sitemap.includes('https://supercoding.org/'),
      'Expected sitemap.xml to list https://supercoding.org/'
    );

    const llmsRes = await fetch(`${this.baseUrl}/llms.txt`);
    assert.strictEqual(llmsRes.status, 200, 'Expected GET /llms.txt to return HTTP 200');
    const llms = (await llmsRes.text()).trim();
    assert.ok(llms.length > 0, 'Expected llms.txt to be non-empty');
    assert.ok(llms.includes(expectedOrigin), `Expected llms.txt to reference ${expectedOrigin}`);
    assert.ok(
      llms.includes('Vibe coding, matured. Software engineering, upgraded.'),
      'Expected llms.txt to include the tagline'
    );
    assert.ok(
      llms.includes('https://www.youtube.com/@supercodingorg'),
      'Expected llms.txt to include the YouTube link'
    );
    assert.ok(llms.includes('almir@optimum.ba'), 'Expected llms.txt to include almir@optimum.ba');
  }
);

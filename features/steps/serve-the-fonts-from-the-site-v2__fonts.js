import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { Given, Then } = require('@cucumber/cucumber');

const GOOGLE_FONT_HOST_RE = /fonts\.(googleapis|gstatic)/;

function walkFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

function findGoogleFontHostMatches(dirs) {
  const matches = [];
  for (const dir of dirs) {
    for (const file of walkFiles(path.resolve(dir))) {
      const content = fs.readFileSync(file, 'utf8');
      if (GOOGLE_FONT_HOST_RE.test(content)) {
        matches.push(path.relative(process.cwd(), file));
      }
    }
  }
  return matches;
}

function extractFontFaceWeights(cssText) {
  const families = new Map();
  let idx = 0;
  while ((idx = cssText.indexOf('@font-face', idx)) !== -1) {
    const open = cssText.indexOf('{', idx);
    if (open === -1) break;
    const close = cssText.indexOf('}', open + 1);
    if (close === -1) break;
    const block = cssText.slice(open + 1, close);
    idx = close + 1;
    let family = null;
    let weight = null;
    for (const rawDecl of block.split(';')) {
      const colon = rawDecl.indexOf(':');
      if (colon === -1) continue;
      const prop = rawDecl.slice(0, colon).trim().toLowerCase();
      const val = rawDecl.slice(colon + 1).trim();
      if (prop === 'font-family') {
        family = val.replace(/^['"]|['"]$/g, '').trim();
      } else if (prop === 'font-weight') {
        weight = val;
      }
    }
    if (family && weight) {
      if (!families.has(family)) families.set(family, new Set());
      families.get(family).add(weight);
    }
  }
  return families;
}

function extractInlineStyles(html) {
  const styles = [];
  let idx = 0;
  while (true) {
    const open = html.indexOf('<style', idx);
    if (open === -1) break;
    const tagEnd = html.indexOf('>', open);
    if (tagEnd === -1) break;
    const close = html.indexOf('</style>', tagEnd + 1);
    if (close === -1) break;
    styles.push(html.slice(tagEnd + 1, close));
    idx = close + 8;
  }
  return styles;
}

Given('serve-the-fonts-from-the-site-v2: the repository checkout is ready', () => {
  assert.ok(fs.existsSync(path.resolve('src')), 'Expected src directory to exist');
  assert.ok(fs.existsSync(path.resolve('public')), 'Expected public directory to exist');
});

Then(
  'serve-the-fonts-from-the-site-v2: no Google font host appears in {string} or {string}',
  (dirA, dirB) => {
    const matches = findGoogleFontHostMatches([dirA, dirB]);
    assert.deepStrictEqual(
      matches,
      [],
      `Expected no Google font hosts in ${dirA} or ${dirB}, found in: ${matches.join(', ')}`,
    );
  },
);

Then(
  'serve-the-fonts-from-the-site-v2: {string} keeps the --sc-font-* family names {string}, {string}, and {string}',
  (layoutPath, displayFamily, bodyFamily, monoFamily) => {
    const content = fs.readFileSync(path.resolve(layoutPath), 'utf8');
    assert.match(
      content,
      new RegExp(`--sc-font-display:\\s*['"]?${displayFamily}['"]?`),
      `Expected --sc-font-display to use ${displayFamily}`,
    );
    assert.match(
      content,
      new RegExp(`--sc-font-body:\\s*['"]?${bodyFamily}['"]?`),
      `Expected --sc-font-body to use ${bodyFamily}`,
    );
    assert.match(
      content,
      new RegExp(`--sc-font-mono:\\s*['"]?${monoFamily}['"]?`),
      `Expected --sc-font-mono to use ${monoFamily}`,
    );
  },
);

Then(
  'serve-the-fonts-from-the-site-v2: {string} removes Google font hosts from font-src and style-src while keeping all other headers and directives',
  (headersPath) => {
    const lines = fs
      .readFileSync(path.resolve(headersPath), 'utf8')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    assert.strictEqual(lines[0], '/*', 'Expected /* rule block in _headers');
    const headers = new Map();
    for (const line of lines.slice(1)) {
      const colon = line.indexOf(':');
      assert.ok(colon > 0, `Expected Header: value line, got: ${line}`);
      headers.set(line.slice(0, colon).trim(), line.slice(colon + 1).trim());
    }

    assert.strictEqual(headers.get('X-Frame-Options'), 'DENY');
    assert.strictEqual(headers.get('X-Content-Type-Options'), 'nosniff');
    assert.strictEqual(headers.get('Referrer-Policy'), 'strict-origin-when-cross-origin');
    assert.strictEqual(
      headers.get('Permissions-Policy'),
      'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    );
    assert.strictEqual(
      headers.get('Strict-Transport-Security'),
      'max-age=31536000; includeSubDomains',
    );

    const csp = headers.get('Content-Security-Policy');
    assert.ok(csp, 'Expected Content-Security-Policy header');
    const directives = csp
      .split(';')
      .map((d) => d.trim().replace(/\s+/g, ' '))
      .filter((d) => d.length > 0);

    assert.deepStrictEqual(directives, [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "form-action 'self'",
      "img-src 'self' data:",
      "font-src 'self' data:",
      "style-src 'self' 'unsafe-inline'",
      "script-src 'self' 'unsafe-inline' https://plausible.io",
      "connect-src 'self' https://plausible.io",
      'upgrade-insecure-requests',
    ]);
  },
);

Given(
  'serve-the-fonts-from-the-site-v2: the site is built with npm run build',
  { timeout: 60000 },
  () => {
    execFileSync('npm', ['run', 'build'], {
      stdio: 'pipe',
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
    });
  },
);

Then(
  'serve-the-fonts-from-the-site-v2: dist contains bundled woff2 font files and no Google font host',
  () => {
    const distDir = path.resolve('dist');
    assert.ok(fs.existsSync(distDir), 'Expected dist directory after build');
    const files = walkFiles(distDir);
    const woff2Files = files.filter((file) => file.endsWith('.woff2'));
    assert.ok(woff2Files.length > 0, 'Expected at least one bundled .woff2 font file in dist');

    const matches = findGoogleFontHostMatches(['dist']);
    assert.deepStrictEqual(
      matches,
      [],
      `Expected no Google font hosts in dist, found in: ${matches.join(', ')}`,
    );
  },
);

Then(
  'serve-the-fonts-from-the-site-v2: built CSS declares @font-face rules only for {string} 600 700 800, {string} 400 500 600 700, and {string} 400 500',
  (displayFamily, bodyFamily, monoFamily) => {
    const distDir = path.resolve('dist');
    const files = walkFiles(distDir);
    const cssChunks = [];

    for (const file of files) {
      if (file.endsWith('.css')) {
        cssChunks.push(fs.readFileSync(file, 'utf8'));
      } else if (file.endsWith('.html')) {
        cssChunks.push(...extractInlineStyles(fs.readFileSync(file, 'utf8')));
      }
    }

    const families = extractFontFaceWeights(cssChunks.join('\n'));
    const actual = Object.fromEntries(
      [...families.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([family, weights]) => [family, [...weights].sort()]),
    );

    assert.deepStrictEqual(actual, {
      [displayFamily]: ['600', '700', '800'],
      [monoFamily]: ['400', '500'],
      [bodyFamily]: ['400', '500', '600', '700'],
    });
  },
);

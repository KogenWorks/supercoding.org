import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { AfterAll, Then, When } = require('@cucumber/cucumber');

let builtOutDir = null;

function ensureBuilt() {
  if (!builtOutDir) {
    builtOutDir = fs.mkdtempSync(path.join(os.tmpdir(), 'supercoding-waitlist-'));
    execFileSync(path.resolve('node_modules/.bin/astro'), ['build', '--outDir', builtOutDir], {
      stdio: 'pipe',
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
    });
  }
  return builtOutDir;
}

function readBody(relPath) {
  const html = fs.readFileSync(path.join(ensureBuilt(), relPath), 'utf8');
  const start = html.indexOf('<body');
  assert.ok(start >= 0, `Expected <body> in ${relPath}`);
  return html.slice(start);
}

function stripScriptsAndStyles(html) {
  return html.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '');
}

function extractText(html) {
  return stripScriptsAndStyles(html)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractHrefs(html) {
  return [...stripScriptsAndStyles(html).matchAll(/<a\b[^>]*href="([^"]*)"/g)].map((m) => m[1]);
}

AfterAll(() => {
  if (builtOutDir) {
    fs.rmSync(builtOutDir, { recursive: true, force: true });
    builtOutDir = null;
  }
});

When('reduce-the-site-to-a-waitlist-page: the site is built with Astro', function () {
  ensureBuilt();
});

Then(
  'reduce-the-site-to-a-waitlist-page: the home page body contains only the waitlist text {string}',
  function (expectedText) {
    const body = readBody('index.html');
    const actualText = extractText(body);
    assert.strictEqual(actualText, expectedText);
  },
);

Then(
  'reduce-the-site-to-a-waitlist-page: the home page body links are exactly {string}',
  function (expectedLinks) {
    const body = readBody('index.html');
    const actualLinks = extractHrefs(body).join(' ');
    assert.strictEqual(actualLinks, expectedLinks);
  },
);

Then(
  'reduce-the-site-to-a-waitlist-page: the home page body has one waitlist form posting to {string} with email input, placeholder {string}, Subscribe button, status region, and submit script',
  function (action, placeholder) {
    const body = readBody('index.html');
    const visible = stripScriptsAndStyles(body);
    const forms = visible.match(/<form\b/g) || [];
    assert.strictEqual(forms.length, 1, `Expected 1 form in index.html, found ${forms.length}`);
    assert.ok(visible.includes(`action="${action}"`), `Expected form action="${action}"`);
    assert.ok(visible.includes('type="email"'), 'Expected email input');
    assert.ok(visible.includes('name="email"'), 'Expected name="email" input');
    assert.ok(visible.includes(`placeholder="${placeholder}"`), `Expected placeholder="${placeholder}"`);
    assert.ok(
      /<button\b[^>]*type="submit"[^>]*>Subscribe<\/button>/.test(visible),
      'Expected Subscribe submit button',
    );
    assert.ok(visible.includes('role="status"'), 'Expected status region');
    assert.ok(body.includes("fetch('/api/waitlist'"), 'Expected waitlist submit script');
  },
);

Then(
  'reduce-the-site-to-a-waitlist-page: {string} has no section anchor links and no nav landmark',
  function (relPath) {
    const visible = stripScriptsAndStyles(readBody(relPath));
    assert.ok(!visible.includes('href="/#'), `${relPath} still links a removed section`);
    assert.ok(!/<nav\b/.test(visible), `${relPath} still contains a <nav> landmark`);
  },
);

Then(
  'reduce-the-site-to-a-waitlist-page: {string} has a footer whose only link is {string} with text {string}',
  function (relPath, expectedHref, expectedText) {
    const visible = stripScriptsAndStyles(readBody(relPath));
    const footerMatch = visible.match(/<footer\b[\s\S]*?<\/footer>/);
    assert.ok(footerMatch, `Expected <footer> in ${relPath}`);
    const footer = footerMatch[0];
    assert.deepStrictEqual(extractHrefs(footer), [expectedHref]);
    assert.strictEqual(extractText(footer), expectedText);
  },
);

Then(
  'reduce-the-site-to-a-waitlist-page: {string} preserves the privacy copy {string}',
  function (relPath, expectedCopy) {
    const visible = stripScriptsAndStyles(readBody(relPath));
    assert.ok(visible.includes(expectedCopy), `Expected ${relPath} to contain: ${expectedCopy}`);
  },
);

Then(
  'reduce-the-site-to-a-waitlist-page: {string} preserves {string}, {string}, and a home link {string}',
  function (relPath, firstText, secondText, homeHref) {
    const visible = stripScriptsAndStyles(readBody(relPath));
    assert.ok(visible.includes(firstText), `Expected ${relPath} to contain: ${firstText}`);
    assert.ok(visible.includes(secondText), `Expected ${relPath} to contain: ${secondText}`);
    assert.ok(extractHrefs(visible).includes(homeHref), `Expected ${relPath} to link to ${homeHref}`);
  },
);

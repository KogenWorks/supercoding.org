import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { After, Given, When, Then } = require('@cucumber/cucumber');

const PREFIX = 'supercoding-privacy-page-and-footer-polish:';
const DRIVER = 'features/steps/supercoding-privacy-page-and-footer-polish__browser/journey.mjs';
const FOOTER_ITEMS = ['Optimum Tech, LLC', 'almir@optimum.ba', '@supercodingorg', 'llms.txt', 'Privacy'];
const ENV = { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' };
delete ENV.NODE_TEST_CONTEXT;

const WRAPPER = `
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const [realAstro, marker, ...args] = process.argv.slice(2);
const run = spawnSync(process.execPath, [realAstro, ...args], { stdio: 'inherit' });
if (run.status !== 0) process.exit(run.status ?? 1);
const fault = process.env.SC_BUILD_FAULT;
if (!fault || args[0] !== 'build') process.exit(0);
const flag = args.indexOf('--outDir');
const outDir = path.resolve(flag >= 0 ? args[flag + 1] : 'dist');
const home = path.join(outDir, 'index.html');
const privacy = path.join(outDir, 'privacy', 'index.html');
const replace = (file, pattern, replacement) => {
  if (!fs.existsSync(file)) return;
  const before = fs.readFileSync(file, 'utf8');
  const after = before.replace(pattern, replacement);
  if (after === before) return;
  fs.writeFileSync(file, after);
  fs.writeFileSync(marker, fault);
};
if (fault === 'no privacy page') {
  if (fs.existsSync(privacy)) {
    fs.rmSync(privacy);
    fs.writeFileSync(marker, fault);
  }
} else if (fault === 'privacy page without Optimum Tech, LLC') {
  replace(privacy, /Optimum Tech, LLC/g, 'Another Company');
} else if (fault === 'privacy page without almir@optimum.ba') {
  replace(privacy, /almir@optimum\\.ba/g, 'nobody@example.com');
} else if (fault === 'home page without a link to /privacy/') {
  replace(home, /href="\\/privacy\\/"/g, 'href="/"');
} else if (fault === 'home footer separated by slashes') {
  replace(home, /\\u00b7|&middot;|&#183;|&#xb7;/gi, '/');
} else {
  console.error('Unknown build fault: ' + fault);
  process.exit(2);
}
`;

let built = false;

function buildSite() {
  if (built && fs.existsSync('dist/index.html')) return;
  fs.rmSync('dist', { recursive: true, force: true });
  execFileSync(path.resolve('node_modules/.bin/astro'), ['build'], { stdio: 'pipe', env: ENV });
  built = true;
}

function inspectSite(world) {
  if (!world.site) {
    world.site = JSON.parse(execFileSync(process.execPath, [DRIVER], { encoding: 'utf8', env: ENV, timeout: 60000 }));
  }
  return world.site;
}

function privacyPage(world) {
  const site = inspectSite(world);
  assert.equal(site.journey, 'reached', site.journey);
  return site.privacy;
}

After(function () {
  if (this.scratch) fs.rmSync(this.scratch, { recursive: true, force: true });
});

Given(`${PREFIX} the site is built`, { timeout: 100000 }, function () {
  buildSite();
});

When(`${PREFIX} the documented command {string} runs from a clean build output`, { timeout: 110000 }, function (command) {
  fs.rmSync('dist', { recursive: true, force: true });
  this.command = spawnSync('sh', ['-c', command], { encoding: 'utf8', env: ENV, timeout: 100000 });
  built = this.command.status === 0;
});

Then(`${PREFIX} the command succeeds`, function () {
  assert.equal(this.command.status, 0, `${this.command.stdout}\n${this.command.stderr}`);
});

Then(`${PREFIX} the built file {string} contains:`, function (file, table) {
  assert.ok(fs.existsSync(file), `${file} was not emitted`);
  const html = fs.readFileSync(file, 'utf8');
  for (const [text] of table.raw()) assert.ok(html.includes(text), `${file} does not contain ${text}`);
});

Then(`${PREFIX} the built privacy page has no em dash and no exclamation mark`, { timeout: 70000 }, function () {
  assert.deepEqual(inspectSite(this).punctuation, { emDashes: 0, exclamationMarks: 0 });
});

Then(
  `${PREFIX} keyboard activation of the home footer link {string} shows a privacy page reading exactly:`,
  { timeout: 70000 },
  function (name, copy) {
    assert.equal(name, 'Privacy');
    const page = privacyPage(this);
    assert.deepEqual(page.headings, ['Privacy']);
    assert.deepEqual(page.copy, copy.split('\n').map((line) => line.trim()).filter(Boolean));
  },
);

Then(`${PREFIX} that page has the title {string} and the canonical URL {string}`, { timeout: 70000 }, function (title, canonical) {
  const page = privacyPage(this);
  assert.equal(page.title, title);
  assert.equal(page.canonical, canonical);
});

Then(`${PREFIX} that page has the same header and footer as the home page`, { timeout: 70000 }, function () {
  const page = privacyPage(this);
  const { home } = inspectSite(this);
  assert.ok(home.header && home.footer, 'The home page has no header or footer');
  assert.deepEqual(page.header, home.header);
  assert.deepEqual(page.footer, home.footer);
});

Then(`${PREFIX} the footer of the {string} page links {string} to {string}`, { timeout: 70000 }, function (name, label, href) {
  const page = name === 'home' ? inspectSite(this).home : privacyPage(this);
  assert.equal(label, 'Privacy');
  assert.deepEqual(page.privacyLinks, [href]);
});

Then(`${PREFIX} the footer items of the {string} page are separated only by {string}`, { timeout: 70000 }, function (name, separator) {
  const page = name === 'home' ? inspectSite(this).home : privacyPage(this);
  const [brand, ...rest] = page.footerTokens;
  assert.equal(brand, 'Super Coding');
  const seen = JSON.stringify(page.footerTokens);
  assert.equal(rest.length, FOOTER_ITEMS.length * 2 - 1, seen);
  assert.deepEqual(rest.filter((_, index) => index % 2 === 1), Array(FOOTER_ITEMS.length - 1).fill(separator), seen);
  assert.deepEqual(rest.filter((_, index) => index % 2 === 0).sort(), [...FOOTER_ITEMS].sort(), seen);
});

Then(`${PREFIX} {string} lists these locations:`, { timeout: 70000 }, function (file, table) {
  assert.equal(file, 'public/sitemap.xml');
  const site = inspectSite(this);
  assert.ok(site.sitemapValid, `${file} is not well-formed XML`);
  assert.deepEqual([...site.sitemapLocations].sort(), table.raw().map(([url]) => url).sort());
});

Given(`${PREFIX} a scratch copy of the checkout whose site build can be altered`, function () {
  this.scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-privacy-spec-'));
  const root = process.cwd();
  const copy = path.join(this.scratch, 'checkout');
  const skipped = new Set(['.git', '.kogen', '.astro', 'dist', 'node_modules']);
  fs.mkdirSync(copy);
  for (const name of fs.readdirSync(root)) {
    if (!skipped.has(name)) fs.cpSync(path.join(root, name), path.join(copy, name), { recursive: true });
  }
  const modules = path.join(copy, 'node_modules');
  fs.mkdirSync(path.join(modules, '.bin'), { recursive: true });
  for (const name of fs.readdirSync(path.join(root, 'node_modules'))) {
    if (name !== '.bin') fs.symlinkSync(path.join(root, 'node_modules', name), path.join(modules, name));
  }
  const wrapper = path.join(this.scratch, 'astro-wrapper.cjs');
  this.marker = path.join(this.scratch, 'fault-applied');
  fs.writeFileSync(wrapper, WRAPPER);
  const realAstro = fs.realpathSync(path.join(root, 'node_modules', '.bin', 'astro'));
  fs.writeFileSync(
    path.join(modules, '.bin', 'astro'),
    `#!/bin/sh\nexec "${process.execPath}" "${wrapper}" "${realAstro}" "${this.marker}" "$@"\n`,
    { mode: 0o755 },
  );
  this.copy = copy;
});

function runSpecCheck(world, fault) {
  fs.rmSync(world.marker, { force: true });
  return spawnSync('sh', ['spec/check.sh'], {
    cwd: world.copy,
    encoding: 'utf8',
    env: { ...ENV, SC_BUILD_FAULT: fault },
    timeout: 60000,
  });
}

Then(`${PREFIX} {string} passes there and fails for each of these faulty builds:`, { timeout: 115000 }, function (command, table) {
  assert.equal(command, 'sh spec/check.sh');
  const control = runSpecCheck(this, '');
  assert.equal(control.status, 0, `${command} failed on the unaltered copy:\n${control.stdout}\n${control.stderr}`);
  const problems = [];
  for (const [fault] of table.raw()) {
    const run = runSpecCheck(this, fault);
    if (!fs.existsSync(this.marker)) problems.push(`${fault}: the build has nothing to alter`);
    else if (run.status === 0) problems.push(`${fault}: ${command} still passes`);
    else assert.equal(run.signal, null, `${fault}: ${command} was stopped by ${run.signal}`);
  }
  assert.deepEqual(problems, []);
});

Then(`${PREFIX} {string} describes the privacy page`, function (file) {
  assert.match(fs.readFileSync(file, 'utf8'), /privacy/i);
});

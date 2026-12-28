import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { SITE, headersFor, visit } from './supercoding-security-headers__browser/journey.mjs';

const require = createRequire(import.meta.url);
const { Given, Then, When } = require('@cucumber/cucumber');

const headerOf = (route, name) =>
  headersFor(path.resolve('dist/_headers'), `${SITE}${route}`).get(name.toLowerCase()) ?? '';

function policiesOf(route) {
  return headerOf(route, 'Content-Security-Policy')
    .split(',')
    .map(
      (policy) =>
        new Map(
          policy
            .split(';')
            .map((part) => part.trim().split(/\s+/))
            .filter(([name]) => name)
            .map(([name, ...sources]) => [name.toLowerCase(), sources]),
        ),
    );
}

Given('supercoding-security-headers: the site is built with npm run build', { timeout: 90000 }, function () {
  fs.rmSync(path.resolve('dist'), { recursive: true, force: true });
  execFileSync('npm', ['run', 'build'], {
    stdio: 'pipe',
    env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
  });
});

Then('supercoding-security-headers: dist\\/_headers is a copy of public\\/_headers', function () {
  assert.ok(fs.existsSync('public/_headers'), 'Expected public/_headers to exist');
  assert.ok(fs.existsSync('dist/_headers'), 'Expected npm run build to write dist/_headers');
  assert.equal(fs.readFileSync('dist/_headers', 'utf8'), fs.readFileSync('public/_headers', 'utf8'));
});

Then('supercoding-security-headers: the built rules serve {string} with these headers:', function (route, table) {
  for (const { header, pattern } of table.hashes()) {
    assert.match(headerOf(route, header), new RegExp(pattern), `${header} on ${route}`);
  }
});

Then('supercoding-security-headers: the policy on {string} allows these sources:', function (route, table) {
  for (const { directive, source } of table.hashes()) {
    const lists = policiesOf(route)
      .map((policy) => policy.get(directive))
      .filter(Boolean);
    assert.ok(
      lists.length > 0 && lists.every((sources) => sources.includes(source)),
      `Expected ${directive} on ${route} to allow ${source}`,
    );
  }
});

Then('supercoding-security-headers: the policy on {string} sets frame-ancestors to {string}', function (route, value) {
  const lists = policiesOf(route)
    .map((policy) => policy.get('frame-ancestors'))
    .filter(Boolean);
  assert.ok(lists.length > 0, `Expected frame-ancestors on ${route}`);
  for (const sources of lists) assert.equal(sources.join(' '), value);
});

When(
  'supercoding-security-headers: a visitor opens the built home page in Chrome and subscribes {string}',
  { timeout: 90000 },
  async function (email) {
    this.email = email;
    this.report = await visit(path.resolve('dist'), path.resolve('dist/_headers'), email);
  },
);

Then('supercoding-security-headers: a page on another origin cannot frame the home page', function () {
  assert.equal(this.report.frameBlocked, true, 'The home page loaded inside a frame on another origin');
});

Then('supercoding-security-headers: Chrome reports no Content Security Policy violation', function () {
  assert.deepEqual(this.report.violations, []);
});

Then('supercoding-security-headers: the visitor sees {string}', function (message) {
  assert.equal(this.report.status, message);
});

Then(
  'supercoding-security-headers: \\/api\\/waitlist receives the address from the page script and from a native form post',
  function () {
    assert.equal(this.report.scriptedEmail, this.email, 'page script POST');
    assert.equal(this.report.nativeEmail, this.email, 'native form POST');
  },
);

Then('supercoding-security-headers: Plausible sends an event and the web font file is requested', function () {
  assert.equal(this.report.plausible, true, 'No request reached https://plausible.io/api/event');
  assert.equal(this.report.fonts, true, 'No web font file was requested');
});

Then('supercoding-security-headers: the Subscribe button is painted {string}', function (color) {
  assert.equal(this.report.buttonColor, color);
});

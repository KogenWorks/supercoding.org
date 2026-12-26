import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

test('build emits the Super Coding F2 landing page and static assets', () => {
  const baseDir = path.resolve('.astro');
  fs.mkdirSync(baseDir, { recursive: true });
  const outDir = fs.mkdtempSync(path.join(baseDir, 'spec-'));
  try {
    execFileSync(path.resolve('node_modules/.bin/astro'), ['build', '--outDir', outDir], {
      stdio: 'pipe',
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
    });
    const html = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');
    const bodyStart = html.indexOf('<body');
    assert.ok(html.includes('<html'));
    assert.ok(bodyStart >= 0);
    const body = html.slice(bodyStart);
    assert.ok(body.includes('Vibe coding, matured. Software engineering, upgraded.'));
    assert.ok(body.includes('action="/api/waitlist"'));
    assert.ok(body.includes('https://www.youtube.com/@supercodingorg'));
    assert.ok(body.includes('Optimum Tech, LLC'));
    assert.ok(body.includes('almir@optimum.ba'));
    assert.ok(!html.includes('Astro Basics'));

    for (const rel of [
      'mark-yellow.svg',
      'mark-dark.svg',
      'favicon.svg',
      'robots.txt',
      'sitemap.xml',
      'llms.txt',
    ]) {
      const target = path.join(outDir, rel);
      assert.ok(fs.existsSync(target), `Expected ${rel} in build output`);
      assert.ok(fs.readFileSync(target, 'utf8').trim().length > 0, `Expected ${rel} to be non-empty`);
    }
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

test('build emits the Super Coding waitlist page, privacy page and static assets', () => {
  const baseDir = path.resolve('.astro');
  fs.mkdirSync(baseDir, { recursive: true });
  const outDir = fs.mkdtempSync(path.join(baseDir, 'spec-'));
  try {
    execFileSync(path.resolve('node_modules/.bin/astro'), ['build', '--outDir', outDir], {
      stdio: 'pipe',
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
    });
    const stripScriptsAndStyles = (markup) =>
      markup.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '');
    const extractText = (markup) =>
      stripScriptsAndStyles(markup)
        .replace(/<[^>]*>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    const extractHrefs = (markup) =>
      [...stripScriptsAndStyles(markup).matchAll(/<a\b[^>]*href="([^"]*)"/g)].map((m) => m[1]);

    const html = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');
    const bodyStart = html.indexOf('<body');
    assert.ok(html.includes('<html'));
    assert.ok(bodyStart >= 0);
    const body = html.slice(bodyStart);
    const visibleHome = stripScriptsAndStyles(body);
    assert.strictEqual(
      extractText(body),
      'Super Coding Vibe coding, matured. Software engineering, upgraded. Super Coding is an independent open engineering movement and weekly dispatch for developers shipping production software with coding agents. Email address Subscribe We only use your email for Super Coding updates. Privacy Privacy',
    );
    assert.deepStrictEqual(extractHrefs(body), ['/', '/privacy/', '/privacy/']);
    assert.strictEqual((visibleHome.match(/<form\b/g) || []).length, 1);
    assert.ok(visibleHome.includes('action="/api/waitlist"'));
    assert.ok(visibleHome.includes('type="email"'));
    assert.ok(visibleHome.includes('name="email"'));
    assert.ok(visibleHome.includes('placeholder="engineer@company.com"'));
    assert.ok(/<button\b[^>]*type="submit"[^>]*>Subscribe<\/button>/.test(visibleHome));
    assert.ok(visibleHome.includes('role="status"'));
    assert.ok(body.includes("fetch('/api/waitlist'"));
    assert.ok(!/<nav\b/.test(visibleHome));
    assert.ok(!html.includes('Astro Basics'));

    const privacyHtml = fs.readFileSync(path.join(outDir, 'privacy', 'index.html'), 'utf8');
    const privacyBodyStart = privacyHtml.indexOf('<body');
    assert.ok(privacyBodyStart >= 0);
    const privacyVisible = stripScriptsAndStyles(privacyHtml.slice(privacyBodyStart));
    assert.ok(!privacyVisible.includes('href="/#'));
    assert.ok(!/<nav\b/.test(privacyVisible));
    assert.ok(privacyHtml.includes('Optimum Tech, LLC'));
    assert.ok(privacyHtml.includes('almir@optimum.ba'));

    for (const paragraph of [
      'This notice covers the public website at supercoding.org. The data controller is Optimum Tech, LLC. If you have questions about privacy, email almir@optimum.ba.',
      'Hosting and analytics: Cloudflare Pages hosts this website. Cloudflare receives the network information needed to deliver pages and protect the site. The site uses Plausible for website analytics; the Privacy page does not load analytics.',
      'Waitlist: Email addresses submitted on the waitlist form are stored in Resend solely to send Super Coding launch and editorial updates. Email almir@optimum.ba anytime to unsubscribe or have your address deleted.',
    ]) {
      assert.ok(privacyHtml.includes(paragraph), `Expected privacy paragraph: ${paragraph}`);
    }
    assert.ok(!privacyHtml.includes('plausible.io/js/'));
    assert.ok(!privacyHtml.includes('plausible.init'));
    assert.ok(html.includes('plausible.io/js/'));
    assert.ok(html.includes('plausible.init'));
    assert.ok(!html.includes('hello@supercoding.org'));
    assert.ok(!privacyHtml.includes('hello@supercoding.org'));
    assert.match(
      html,
      /<\/form>\s*<p\b[^>]*>We only use your email for Super Coding updates\.\s*<a\b[^>]*href="\/privacy\/"[^>]*>Privacy<\/a><\/p>/,
    );

    for (const [label, visible] of [
      ['index.html', visibleHome],
      ['privacy/index.html', privacyVisible],
    ]) {
      const footerMatch = visible.match(/<footer\b[\s\S]*?<\/footer>/);
      assert.ok(footerMatch, `Expected <footer> in ${label}`);
      assert.deepStrictEqual(extractHrefs(footerMatch[0]), ['/privacy/']);
      assert.strictEqual(extractText(footerMatch[0]), 'Privacy');
    }

    for (const rel of [
      '404.html',
      'mark-yellow.svg',
      'mark-dark.svg',
      'favicon.svg',
      'og-card.png',
      'robots.txt',
      'sitemap.xml',
      'llms.txt',
      '_headers',
    ]) {
      const target = path.join(outDir, rel);
      assert.ok(fs.existsSync(target), `Expected ${rel} in build output`);
      assert.ok(fs.statSync(target).size > 0, `Expected ${rel} to be non-empty`);
    }

    const head = html.slice(0, bodyStart);
    assert.ok(head.includes('<meta property="og:image" content="https://supercoding.org/og-card.png">'));
    assert.ok(head.includes('<meta name="twitter:image" content="https://supercoding.org/og-card.png">'));

    const ldStartTag = '<script type="application/ld+json">';
    const ldStart = head.indexOf(ldStartTag);
    assert.ok(ldStart >= 0, 'Expected application/ld+json script in head');
    const ldEnd = head.indexOf('</script>', ldStart + ldStartTag.length);
    assert.ok(ldEnd > ldStart, 'Expected closing script tag for JSON-LD');
    const structuredData = JSON.parse(head.slice(ldStart + ldStartTag.length, ldEnd));
    assert.strictEqual(structuredData['@context'], 'https://schema.org');
    assert.ok(Array.isArray(structuredData['@graph']));
    const orgNode = structuredData['@graph'].find((item) => item['@type'] === 'Organization');
    const siteNode = structuredData['@graph'].find((item) => item['@type'] === 'WebSite');
    assert.ok(orgNode, 'Expected Organization node in JSON-LD');
    assert.strictEqual(orgNode.name, 'Super Coding');
    assert.strictEqual(orgNode.url, 'https://supercoding.org/');
    assert.strictEqual(orgNode.email, 'almir@optimum.ba');
    assert.ok(siteNode, 'Expected WebSite node in JSON-LD');
    assert.strictEqual(siteNode.name, 'Super Coding');
    assert.strictEqual(siteNode.url, 'https://supercoding.org/');

    const sitemapXml = fs.readFileSync(path.join(outDir, 'sitemap.xml'), 'utf8');
    assert.ok(sitemapXml.includes('<?xml version="1.0" encoding="UTF-8"?>'));
    assert.ok(sitemapXml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
    assert.ok(sitemapXml.includes('<loc>https://supercoding.org/</loc>'));
    assert.ok(sitemapXml.includes('</urlset>'));

    const notFoundHtml = fs.readFileSync(path.join(outDir, '404.html'), 'utf8');
    const notFoundBodyStart = notFoundHtml.indexOf('<body');
    assert.ok(notFoundBodyStart >= 0);
    const notFoundBody = notFoundHtml.slice(notFoundBodyStart);
    assert.ok(!notFoundBody.includes('href="/#'));
    assert.ok(!/<nav\b/.test(notFoundBody));
    assert.ok(notFoundBody.includes('Page not found.'));
    assert.ok(notFoundBody.includes('href="/"'));
    assert.ok(notFoundBody.includes('HTTP 404'));
    assert.ok(!notFoundBody.includes('action="/api/waitlist"'));
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});

function walkDirFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkDirFiles(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

function collectFontFaceWeights(cssText) {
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

test('source files and public/_headers remove Google font hosts while keeping font families and CSP directives', () => {
  const googleFontHostRe = /fonts\.(googleapis|gstatic)/;
  for (const dir of ['src', 'public']) {
    for (const file of walkDirFiles(path.resolve(dir))) {
      const content = fs.readFileSync(file, 'utf8');
      assert.ok(
        !googleFontHostRe.test(content),
        `Unexpected Google font host in ${path.relative(process.cwd(), file)}`,
      );
    }
  }

  const layout = fs.readFileSync(path.resolve('src/layouts/Layout.astro'), 'utf8');
  assert.match(layout, /--sc-font-display:\s*'Bricolage Grotesque'/);
  assert.match(layout, /--sc-font-body:\s*'DM Sans'/);
  assert.match(layout, /--sc-font-mono:\s*'DM Mono'/);

  const lines = fs
    .readFileSync(path.resolve('public/_headers'), 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  assert.strictEqual(lines[0], '/*');
  const headers = new Map();
  for (const line of lines.slice(1)) {
    const colon = line.indexOf(':');
    assert.ok(colon > 0);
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

  const directives = headers
    .get('Content-Security-Policy')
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
});

test('built site bundles self-hosted woff2 fonts for the requested weights only with no Google font hosts', () => {
  const baseDir = path.resolve('.astro');
  fs.mkdirSync(baseDir, { recursive: true });
  const outDir = fs.mkdtempSync(path.join(baseDir, 'fonts-spec-'));
  try {
    execFileSync(path.resolve('node_modules/.bin/astro'), ['build', '--outDir', outDir], {
      stdio: 'pipe',
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
    });

    const files = walkDirFiles(outDir);
    const woff2Files = files.filter((file) => file.endsWith('.woff2'));
    assert.ok(woff2Files.length > 0, 'Expected bundled .woff2 font files in build output');

    const googleFontHostRe = /fonts\.(googleapis|gstatic)/;
    const cssChunks = [];
    for (const file of files) {
      if (file.endsWith('.css') || file.endsWith('.html') || file.endsWith('.js') || file.endsWith('_headers')) {
        const content = fs.readFileSync(file, 'utf8');
        assert.ok(
          !googleFontHostRe.test(content),
          `Unexpected Google font host in ${path.relative(outDir, file)}`,
        );
        if (file.endsWith('.css')) {
          cssChunks.push(content);
        } else if (file.endsWith('.html')) {
          let idx = 0;
          while (true) {
            const open = content.indexOf('<style', idx);
            if (open === -1) break;
            const tagEnd = content.indexOf('>', open);
            if (tagEnd === -1) break;
            const close = content.indexOf('</style>', tagEnd + 1);
            if (close === -1) break;
            cssChunks.push(content.slice(tagEnd + 1, close));
            idx = close + 8;
          }
        }
      }
    }

    const families = collectFontFaceWeights(cssChunks.join('\n'));
    const actual = Object.fromEntries(
      [...families.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([family, weights]) => [family, [...weights].sort()]),
    );

    assert.deepStrictEqual(actual, {
      'Bricolage Grotesque': ['600', '700', '800'],
      'DM Mono': ['400', '500'],
      'DM Sans': ['400', '500', '600', '700'],
    });
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});

test('waitlist API forwards valid JSON, URL-encoded, and multipart emails to Resend', async () => {
  const { onRequestPost } = await import('../functions/api/waitlist.ts');
  const originalFetch = globalThis.fetch;
  const calls = [];
  const env = {
    RESEND_API_KEY: 're_unit_test_key_123456',
    RESEND_AUDIENCE_ID: 'aud_unit_test_123',
  };

  globalThis.fetch = async (url, init = {}) => {
    calls.push({
      url: String(url),
      method: init.method,
      headers: Object.fromEntries(new Headers(init.headers).entries()),
      body: init.body,
    });
    return new Response(JSON.stringify({ id: 'contact_1' }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  try {
    const formData = new FormData();
    formData.set('email', '  multipart@example.com  ');

    const cases = [
      {
        expectedEmail: 'json@example.com',
        request: new Request('https://supercoding.org/api/waitlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: '  json@example.com  ' }),
        }),
      },
      {
        expectedEmail: 'form@example.com',
        request: new Request('https://supercoding.org/api/waitlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ email: '  form@example.com  ' }).toString(),
        }),
      },
      {
        expectedEmail: 'multipart@example.com',
        request: new Request('https://supercoding.org/api/waitlist', {
          method: 'POST',
          body: formData,
        }),
      },
    ];

    for (const item of cases) {
      const before = calls.length;
      const res = await onRequestPost({ request: item.request, env });
      assert.strictEqual(res.status, 200);
      assert.deepStrictEqual(await res.json(), { ok: true });
      assert.strictEqual(calls.length, before + 1);
      const call = calls[before];
      assert.strictEqual(call.url, 'https://api.resend.com/audiences/aud_unit_test_123/contacts');
      assert.strictEqual(call.method, 'POST');
      assert.strictEqual(call.headers['authorization'], 'Bearer re_unit_test_key_123456');
      assert.ok((call.headers['content-type'] || '').includes('application/json'));
      assert.deepStrictEqual(JSON.parse(call.body), { email: item.expectedEmail });
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('waitlist API returns 400 on missing, blank, malformed email or invalid JSON without calling fetch', async () => {
  const { onRequestPost } = await import('../functions/api/waitlist.ts');
  const originalFetch = globalThis.fetch;
  let fetchCalled = false;
  globalThis.fetch = async () => {
    fetchCalled = true;
    return new Response(null, { status: 200 });
  };

  const env = {
    RESEND_API_KEY: 're_unit_test_key_123456',
    RESEND_AUDIENCE_ID: 'aud_unit_test_123',
  };

  try {
    const requests = [
      new Request('https://supercoding.org/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      }),
      new Request('https://supercoding.org/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: '   ' }),
      }),
      new Request('https://supercoding.org/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'not-an-email' }),
      }),
      new Request('https://supercoding.org/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{invalid-json',
      }),
      new Request('https://supercoding.org/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: '',
      }),
    ];

    for (const request of requests) {
      const res = await onRequestPost({ request, env });
      assert.strictEqual(res.status, 400);
      const body = await res.json();
      assert.strictEqual(body.ok, false);
      assert.ok(typeof body.error === 'string' && body.error.length > 0);
    }
    assert.strictEqual(fetchCalled, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('waitlist API returns 503 when Resend env vars are missing or blank without calling fetch', async () => {
  const { onRequestPost } = await import('../functions/api/waitlist.ts');
  const originalFetch = globalThis.fetch;
  let fetchCalled = false;
  globalThis.fetch = async () => {
    fetchCalled = true;
    return new Response(null, { status: 200 });
  };

  try {
    const envs = [
      {},
      { RESEND_API_KEY: '   ', RESEND_AUDIENCE_ID: 'aud_unit_test_123' },
      { RESEND_API_KEY: 're_unit_test_key_123456', RESEND_AUDIENCE_ID: '' },
    ];

    for (const env of envs) {
      const request = new Request('https://supercoding.org/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'engineer@example.com' }),
      });
      const res = await onRequestPost({ request, env });
      assert.strictEqual(res.status, 503);
      const body = await res.json();
      assert.strictEqual(body.ok, false);
      assert.ok(typeof body.error === 'string' && body.error.length > 0);
    }
    assert.strictEqual(fetchCalled, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('waitlist API returns clean error without leaking API key on upstream or network failure', async () => {
  const { onRequestPost } = await import('../functions/api/waitlist.ts');
  const originalFetch = globalThis.fetch;
  const secretKey = 're_unit_secret_never_leak_999';
  const env = {
    RESEND_API_KEY: secretKey,
    RESEND_AUDIENCE_ID: 'aud_unit_test_123',
  };

  try {
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ message: `Failed for ${secretKey}` }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    const res1 = await onRequestPost({
      request: new Request('https://supercoding.org/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'engineer@example.com' }),
      }),
      env,
    });
    assert.strictEqual(res1.status, 503);
    const text1 = await res1.text();
    assert.ok(!text1.includes(secretKey));
    const json1 = JSON.parse(text1);
    assert.strictEqual(json1.ok, false);
    assert.ok(typeof json1.error === 'string' && json1.error.length > 0);

    globalThis.fetch = async () => {
      throw new Error(`ECONNREFUSED ${secretKey}`);
    };
    const res2 = await onRequestPost({
      request: new Request('https://supercoding.org/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'engineer@example.com' }),
      }),
      env,
    });
    assert.strictEqual(res2.status, 503);
    const text2 = await res2.text();
    assert.ok(!text2.includes(secretKey));
    const json2 = JSON.parse(text2);
    assert.strictEqual(json2.ok, false);
    assert.ok(typeof json2.error === 'string' && json2.error.length > 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

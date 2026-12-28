# Add security headers to supercoding.org

Slug: supercoding-security-headers
Model: not applicable — static response headers have no state
Acceptance:
- .kogen/intents/supercoding-security-headers/acceptance.feature
- features/steps/supercoding-security-headers__headers.js
- features/steps/supercoding-security-headers__browser/journey.mjs

`supercoding.org` (`KogenWorks/supercoding.org`) has no `public/_headers` file. On live `https://supercoding.org/`, `surface check supercoding.org --json` reports `frame_protection: false` and `content_security_policy: false` (3/5 security headers).

Add `public/_headers` for Cloudflare Pages and Astro, following the pattern of `KogenWorks/kogen.dev`'s `public/_headers`. `npm run build` copies it to `dist/_headers`, and `sh spec/check.sh` passes. The site sends `X-Frame-Options: DENY` (`SAMEORIGIN` is also accepted), `Content-Security-Policy` with `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security` and `Permissions-Policy`.

The CSP explicitly allows `'self'`, `'unsafe-inline'` for scripts and styles, `https://plausible.io` in `script-src` and `connect-src`, `'self'` in `connect-src` and `form-action` for `/api/waitlist`, and `'self'` and `data:` for fonts and images. Plausible analytics (`https://plausible.io/js/pa-yvnm6AjcUCq_aI0LiwDjf.js`), `POST /api/waitlist`, fonts and styles keep working. Page markup, styles and the waitlist function do not change.

## Decisions
- `public/_headers` has one `/*` rule that follows `KogenWorks/kogen.dev`'s `public/_headers` and adds `X-Frame-Options: DENY`: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`, `Strict-Transport-Security: max-age=31536000; includeSubDomains`, and the `Content-Security-Policy` of the next decision. The `Cache-Control` rules of kogen.dev are not copied. (decision: D1, round 1) (assumption: confirm that no supercoding.org subdomain needs plain HTTP, because includeSubDomains covers every subdomain; the kogen.dev file was read from its public main branch on GitHub) (source: request)
- The `Content-Security-Policy` is `default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; img-src 'self' data:; font-src 'self' data: https://fonts.gstatic.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; script-src 'self' 'unsafe-inline' https://plausible.io; connect-src 'self' https://plausible.io; upgrade-insecure-requests`, with no console CSP violations on `/` or waitlist submission and without breaking Plausible analytics, `POST /api/waitlist`, fonts, or styles. (decision: D2, round 1) (evidence: src/layouts/Layout.astro; src/pages/index.astro) (source: request)
- The Google Fonts hosts `https://fonts.googleapis.com` in `style-src` and `https://fonts.gstatic.com` in `font-src` are allowed beside the request's sources because the layout loads its fonts from them; fonts are not moved into the repository. `form-action` is `'self'`, not kogen.dev's `'none'`, because the waitlist form posts to `/api/waitlist`. (decision: D3, round 1) (evidence: src/layouts/Layout.astro; src/pages/index.astro) (source: request)
- Headers come only from `public/_headers`, and `functions/api/waitlist.ts` is unchanged. Open limit: Cloudflare Pages does not apply `_headers` to Pages Functions responses, so `/api/waitlist` responses do not carry these headers. (decision: D4, round 1) (evidence: functions/api/waitlist.ts) (assumption: the limit is taken from https://developers.cloudflare.com/pages/configuration/headers/) (source: request)
- `spec/app.spec.test.mjs` asserts that the build emits `_headers` and `spec/app.feature` names it; `spec/check.sh` and `package.json` stay unchanged and no dependency is added. (decision: D5, round 1) (evidence: spec/app.spec.test.mjs; spec/check.sh; package.json) (source: request)
- This change is proved by built-header verification of `dist/_headers`. The live check `surface check supercoding.org --json` runs after deployment and is expected to show all 5/5 security headers (`strict_transport_security`, `x_content_type_options`, `frame_protection`, `referrer_policy`, `content_security_policy`). (decision: D6, round 1) (assumption: confirm the live result after deployment; it cannot be read from the checkout) (source: request)

## Source comparison
- addressed: `public/_headers` copied to `dist/_headers` by `npm run build`, and `sh spec/check.sh` passing; D5, first scenario and the configured checks.
- addressed: `X-Frame-Options: DENY` or `SAMEORIGIN`, `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security`, `Permissions-Policy`; D1 and both scenarios.
- addressed: `'self'`, `'unsafe-inline'`, `https://plausible.io`, `script-src`, `connect-src`, `form-action`, `/api/waitlist`, `data:`, and no console CSP violations; D2, D3 and both scenarios.
- addressed: the request's font sources `'self'` / `data:` are a minimum; the live Google Fonts hosts are also needed so that fonts do not break (D3).
- addressed: the kogen.dev pattern has no `X-Frame-Options`, which the request requires, so it is added (D1).
- addressed: live verification of 5/5 headers is a check after deployment; built headers are verified here (D6).

## Tests
- The build ships `_headers`: add `_headers` to the files that the build test of `spec/app.spec.test.mjs` requires in the build output, and name it in `spec/app.feature` (integration)
- The built rules send the baseline security headers and allow the requested sources: The build ships the baseline security headers (scenario)
- The site keeps working, with no CSP violation and no framing, while the policy is enforced: A visitor joins the dispatch while the policy is enforced (scenario)
- The waitlist API keeps its behavior: the waitlist API tests in `spec/app.spec.test.mjs` (existing)

## Proof size
One small browser driver is needed. No existing step or fixture of this Intent can send the headers of `_headers` to a browser and read CSP violations. The driver answers every request itself on the real `https://supercoding.org` origin, so no network or local server is used.

## Feasibility
- evidence: {"id":"browser-observer","kind":"observer","inputs":["features/steps/supercoding-security-headers__browser/journey.mjs",".kogen/intents/supercoding-security-headers/observer-good.headers",".kogen/intents/supercoding-security-headers/observer-bad.headers","src/layouts/Layout.astro","src/pages/index.astro"],"observers":["features/steps/supercoding-security-headers__browser/journey.mjs"],"checks":[{"name":"good","command":"node features/steps/supercoding-security-headers__browser/journey.mjs .kogen/intents/supercoding-security-headers/observer-good.headers","exit":0,"output":"frame blocked: yes\nsubscribed: yes\nnative post: yes\nplausible event: yes\nfont file: yes\nbutton colour: yes\nviolations: none\n"},{"name":"bad","command":"node features/steps/supercoding-security-headers__browser/journey.mjs .kogen/intents/supercoding-security-headers/observer-bad.headers","exit":1,"output":"frame blocked: yes\nsubscribed: yes\nnative post: no\nplausible event: yes\nfont file: no\nbutton colour: yes\nviolations: form-action https://supercoding.org/api/waitlist | style-src-elem https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700;800&family=DM+Mono:wght@400;500&family=DM+Sans:wght@400;500;600;700&display=swap\n"}]}

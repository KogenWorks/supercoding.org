# Add Resend waitlist API and form submission

Slug: supercoding-resend-waitlist-api
Model: not applicable — stateless Cloudflare Pages Function, environment template, and single-request form handler with no state machine
Acceptance:
- .kogen/intents/supercoding-resend-waitlist-api/acceptance.feature
- features/steps/supercoding-resend-waitlist-api__waitlist.js

On `main` (`f76d123`), `functions/api/waitlist.ts` and `.env.example` do not exist, and submitting `#waitlist-form` (`POST /api/waitlist`) has no Cloudflare Pages Function handler and no inline client-side submission script. Add the Cloudflare Pages Function, document the required environment variables in `.env.example`, wire inline client-side submission on the landing page waitlist form, and add automated unit tests run by `node --test` under `sh spec/check.sh`.

### Endpoint Contract (`functions/api/waitlist.ts`)

- Export `onRequestPost` in `functions/api/waitlist.ts` using erasable TypeScript syntax so Node executes it directly in tests while remaining a valid Cloudflare Pages Function.
- Accept `email` from either JSON (`application/json`: `{ "email": "..." }`) or form-encoded bodies (`application/x-www-form-urlencoded` or `multipart/form-data`).
- Trim and validate `email`. Missing, empty, malformed email, or unparseable JSON returns HTTP `400` with JSON `{ ok: false, error: "..." }` without calling `fetch`.
- If `env.RESEND_API_KEY` or `env.RESEND_AUDIENCE_ID` is missing or blank, return HTTP `503` with JSON `{ ok: false, error: "..." }` without crashing, throwing, or calling `fetch`.
- When configured, send `POST https://api.resend.com/audiences/${env.RESEND_AUDIENCE_ID}/contacts` with `Authorization: Bearer ${env.RESEND_API_KEY}`, `Content-Type: application/json`, and JSON body `{ email }`.
- On upstream `2xx`, return HTTP `200` with JSON `{ ok: true }`.
- On upstream non-`2xx` or network error, return HTTP `503` (or clean error JSON with `ok: false`) without leaking secrets or API keys.
- Never hardcode credentials. Cloudflare Pages production and preview env vars (`RESEND_API_KEY` and `RESEND_AUDIENCE_ID`) are configured externally; do not commit any secret values.

### Environment Template (`.env.example`)

- Add `.env.example` listing `RESEND_API_KEY=` and `RESEND_AUDIENCE_ID=` with placeholder/empty values only and no real secret values.

### Client Form Wiring (`src/pages/index.astro` and `dist/index.html`)

- Attach a lightweight inline `<script>` (`<script is:inline>`) to `#waitlist-form` in `src/pages/index.astro` (emitted in built `dist/index.html`) that intercepts `submit` without reloading the page, posts `{ email }` as JSON to `/api/waitlist`, disables the submit button while in flight, updates the form's `role="status"` element with plain peer-engineer success or error copy (zero em dashes, zero exclamation marks), and re-enables the button.

### Automated Tests and Protected Files

- Add automated unit tests run via `node --test` in `spec/app.spec.test.mjs` (or a dedicated test file invoked from it) that stub `globalThis.fetch` to verify:
  - Valid JSON and form-encoded email with configured env returns `200` and `{ ok: true }`, and calls the expected Resend endpoint with `Authorization: Bearer ...` and `{ email }`.
  - Invalid/missing email returns `400` and `{ ok: false, ... }` without calling `fetch`.
  - Missing `RESEND_API_KEY` or `RESEND_AUDIENCE_ID` returns `503` and `{ ok: false, ... }` without calling `fetch`.
  - Upstream non-`2xx` response returns a clean `ok: false` JSON error without leaking the API key.
- Keep protected files `package.json` and `spec/check.sh` unchanged, and keep `sh spec/check.sh` and `npm run build` exiting 0.

## Decisions
- Implement POST /api/waitlist as a Cloudflare Pages Function in functions/api/waitlist.ts exporting onRequestPost using erasable TypeScript syntax so Node executes it directly (decision: D1, round 1) (constraint: Export onRequestPost in functions/api/waitlist.ts without hardcoded credentials) (constraint: Keep package.json and spec/check.sh unmodified) (evidence: .kogen/project.yaml; package.json; tsconfig.json; spec/check.sh) (assumption: Node 24 executes erasable TypeScript directly without a compilation step) (source: request)
- Wire inline client-side submission handling for #waitlist-form in src/pages/index.astro using an inline script that posts JSON to /api/waitlist and updates the sibling role="status" element (decision: D2, round 1) (constraint: Keep status copy free of em dashes and exclamation marks) (constraint: Preserve existing #waitlist-form attributes and role="status" element) (evidence: src/pages/index.astro) (source: request)
- Document RESEND_API_KEY and RESEND_AUDIENCE_ID with empty or placeholder values in .env.example without committing secret values (decision: D3, round 1) (constraint: Include RESEND_API_KEY= and RESEND_AUDIENCE_ID= with no real secret values) (evidence: .gitignore) (source: request)
- Add automated waitlist unit tests executed by node --test via spec/app.spec.test.mjs so sh spec/check.sh runs them without modifying protected files (decision: D4, round 1) (constraint: Stub globalThis.fetch in waitlist unit tests) (constraint: Keep sh spec/check.sh and npm run build exiting 0) (evidence: spec/check.sh; spec/app.spec.test.mjs; .kogen/project.yaml) (source: request)

## Source comparison
- Acceptance item 1 (`functions/api/waitlist.ts` exists and exports `onRequestPost`, handling JSON, `application/x-www-form-urlencoded`, `multipart/form-data`, email trimming/validation, missing env `503`, Resend `POST` forwarding, `200 { ok: true }`, and clean error without secret leaks): addressed in `acceptance.feature` Scenarios 1 to 4 and `intent.md`.
- Acceptance item 2 (`.env.example` exists and documents `RESEND_API_KEY` and `RESEND_AUDIENCE_ID` without real secret values): addressed in `acceptance.feature` Scenario 5 and `intent.md`.
- Acceptance item 3 (`src/pages/index.astro` and built `dist/index.html` include inline `<script>` submission handling for `#waitlist-form` calling `/api/waitlist`, disabling button in flight, updating `role="status"` without page reload, and re-enabling button): addressed in `acceptance.feature` Scenario 6 and `intent.md`.
- Acceptance item 4 (automated tests covering valid JSON, valid form-encoded, invalid email `400`, missing env vars `503`, and upstream error without secret leak pass under `sh spec/check.sh`): addressed in `## Tests`, `intent.md`, and configured `spec` check (`sh spec/check.sh`).
- Acceptance item 5 (`npm run build` exits 0 and protected files `package.json` and `spec/check.sh` remain unchanged): addressed by configured `build` check (`npm run build`), `.kogen/project.yaml` protection, and `intent.md`.

## Proof size
The step file includes a minimal Chrome DevTools Protocol driver over Node's built-in WebSocket and a controllable local HTTP server because `package.json` is protected and has no browser automation library installed; this is required to observe the real `#waitlist-form` client-side submission, no-reload behavior, in-flight disabled button state, and `role="status"` updates on the built and served `dist/index.html`.

## Tests
- Valid JSON, URL-encoded, and multipart email submissions return 200 with ok true and forward trimmed email to Resend contacts API: add unit tests stubbing globalThis.fetch in spec/app.spec.test.mjs and verify in acceptance scenario (unit)
- Missing, blank, or malformed email returns 400 with ok false and error message without calling fetch: add unit tests in spec/app.spec.test.mjs and verify in acceptance scenario (unit)
- Missing or blank RESEND_API_KEY or RESEND_AUDIENCE_ID returns 503 with ok false and error message without calling fetch: add unit tests in spec/app.spec.test.mjs and verify in acceptance scenario (unit)
- Upstream non-2xx response or network error returns clean ok false JSON without leaking RESEND_API_KEY: add unit tests in spec/app.spec.test.mjs and verify in acceptance scenario (unit)
- Environment template .env.example documents RESEND_API_KEY and RESEND_AUDIENCE_ID without real secrets: verify .env.example entries in acceptance scenario (scenario)
- Landing page #waitlist-form submits JSON to /api/waitlist without reloading, disables submit button while in flight, updates role="status" with clean copy, and re-enables button: verify served dist/index.html in headless browser acceptance scenario (scenario)
- Configured spec and build checks pass without modifying protected package.json or spec/check.sh: run sh spec/check.sh and npm run build (existing)

## Feasibility
- none

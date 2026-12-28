# Reduce site to a single-screen waitlist page

Slug: reduce-the-site-to-a-waitlist-page
Model: not applicable — static site layout and copy reduction with no stateful protocol or transition rules
Acceptance:
- .kogen/intents/reduce-the-site-to-a-waitlist-page/acceptance.feature
- features/steps/reduce-the-site-to-a-waitlist-page__waitlist.js

Reduce `supercoding.org` from a multi-section site to a single-screen waitlist page while preserving the waitlist form, privacy page copy, 404 page error content, layout metadata, waitlist API, and static assets.

In `src/pages/index.astro`, keep only the header brand link (via `SitePage`), the existing h1, the first sentence of the hero lead, the unchanged email form (label, field, placeholder, Subscribe button, status region, and inline submit script) followed by the privacy notice, and the reduced footer. Remove the eyebrow, hero buttons, second hero sentence, manifesto, practice, YouTube, and dispatch header/copy sections, together with styles used only by removed parts.

In `src/components/SitePage.astro`, remove the header nav, all footer items except the Privacy link to `/privacy/`, their unused styles, and the unused `sectionBase` prop. Update `src/pages/privacy.astro` to stop passing `sectionBase` while keeping its title and body copy unchanged. In `src/pages/404.astro`, remove the header nav and its styles while keeping the rest of the page unchanged.

Update `spec/app.feature` and `spec/app.spec.test.mjs` to describe and check the reduced waitlist page, keeping all existing checks on the waitlist form, notice, waitlist API, privacy page, analytics, JSON-LD, social metadata, sitemap, static files, and 404.

Leave unchanged: `src/layouts/Layout.astro`, `functions/api/waitlist.ts`, `public/` (including `_headers`), `package.json`, `spec/check.sh`, `README.md`, and earlier Intents under `.kogen/intents/` with their step files under `features/steps/`.

## Decisions
- Keep the home page as a single-screen waitlist page with only the header brand link, h1, first hero lead sentence, unchanged waitlist form and notice, and footer Privacy link (decision: D1, round 1) (constraint: Write no new copy and rewrite no sentence) (evidence: src/pages/index.astro; src/components/SitePage.astro) (source: request)
- Remove the shared header nav, extra footer items, and unused sectionBase prop from SitePage while preserving privacy page copy and 404 page content without nav (decision: D2, round 1) (constraint: Keep src/layouts/Layout.astro, functions/api/waitlist.ts, public/, package.json, spec/check.sh, and README.md unchanged) (evidence: src/components/SitePage.astro; src/pages/privacy.astro; src/pages/404.astro) (source: request)
- Update spec/app.feature and spec/app.spec.test.mjs to check the reduced waitlist page while preserving all checks on the waitlist form, notice, waitlist API, privacy page, analytics, JSON-LD, social metadata, sitemap, static files, and 404 (decision: D3, round 1) (evidence: spec/app.feature; spec/app.spec.test.mjs; spec/check.sh) (source: request)

## Source comparison
- Home page reduction (`src/pages/index.astro`, `src/components/SitePage.astro`): addressed by D1 and `acceptance.feature` scenario "Home page builds as a single-screen waitlist page".
- Shared shell, privacy page, and 404 nav removal (`src/components/SitePage.astro`, `sectionBase`, `src/pages/privacy.astro`, `src/pages/404.astro`): addressed by D2, `acceptance.feature` scenarios "Privacy page keeps its copy with the reduced header and footer" and "404 page drops its nav while keeping its error content", and the one-time proof for `sectionBase`.
- Spec updates (`spec/app.feature`, `spec/app.spec.test.mjs`) and unchanged files (`src/layouts/Layout.astro`, `functions/api/waitlist.ts`, `public/`, `_headers`, `package.json`, `spec/check.sh`, `.kogen/intents/`, `features/steps/`): addressed by D2 and D3.
- Request acceptance commands after `npm ci`: `sh spec/check.sh`, `npm run build`, and:
```sh
npm run build && node -e '
const fs = require("fs");
const read = (f) => fs.readFileSync("dist/" + f, "utf8");
const body = (h) => h.slice(h.indexOf("<body")).replace(/<(script|style)\b[\s\S]*?<\/\1>/g, "");
const home = body(read("index.html"));
const text = home.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const want = "Super Coding Vibe coding, matured. Software engineering, upgraded. Super Coding is an independent open engineering movement and weekly dispatch for developers shipping production software with coding agents. Email address Subscribe We only use your email for Super Coding updates. Privacy Privacy";
const links = [...home.matchAll(/<a\b[^>]*href="([^"]*)"/g)].map((m) => m[1]).join(" ");
const fail = (m) => { console.error(m); process.exit(1); };
if ((home.match(/<form\b/g) || []).length !== 1 || !home.includes("action=\"/api/waitlist\"")) fail("home: not exactly one waitlist form");
if (text !== want) fail("home text: " + text);
if (links !== "/ /privacy/ /privacy/") fail("home links: " + links);
for (const f of ["privacy/index.html", "404.html"]) if (body(read(f)).includes("href=\"/#")) fail(f + ": links a removed section");
if (!body(read("privacy/index.html")).includes("The data controller is Optimum Tech, LLC.")) fail("privacy copy missing");
'
```

## Tests
- Home page emits only the reduced waitlist content, links, and form with privacy notice: update the Astro build spec in spec/app.spec.test.mjs and cover with acceptance scenarios (integration)
- Privacy page and 404 page drop removed section links and nav while keeping their body content: update the Astro build spec in spec/app.spec.test.mjs and cover with acceptance scenarios (integration)
- Waitlist API, analytics, JSON-LD, social metadata, sitemap, and static files stay unchanged: existing assertions in spec/app.spec.test.mjs (existing)

## One-time proofs
- sectionBase prop removed: `! grep -q 'sectionBase' src/components/SitePage.astro src/pages/privacy.astro`

## Feasibility
- none

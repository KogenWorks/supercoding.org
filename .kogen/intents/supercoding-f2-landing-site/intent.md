# Replace Astro starter with Super Coding F2 site

Slug: supercoding-f2-landing-site
Model: not applicable — static Astro landing page, brand assets, and discovery files with no state machine
Acceptance:
- .kogen/intents/supercoding-f2-landing-site/acceptance.feature
- features/steps/supercoding-f2-landing-site__site.js

Replace the default Astro starter on `main` (`f76d123`) in `KogenWorks/supercoding.org` (`src/pages/index.astro` rendering `Welcome.astro` and `src/layouts/Layout.astro` with title `Astro Basics`) with the locked F2 (`Manifesto Press x Signal Flag`, Studio brand `supercoding@latest` rev 61, brief `design-brief-brand-supercoding-f2-brief` rev 1) static landing and manifesto site in Astro.

### Brand Assets

Write the locked Swallowtail S SVGs from Studio brand `supercoding` rev 61 (`brand-supercoding-f2-mark-yellow` rev 53, `brand-supercoding-f2-mark-dark` rev 50, `brand-supercoding-f2-favicon-16` rev 47, `brand-supercoding-f2-og` rev 60) verbatim to `public/mark-yellow.svg`, `public/mark-dark.svg`, and `public/favicon.svg`, and update `<link rel="icon">` in `src/layouts/Layout.astro` to use `/favicon.svg`:

```svg
<!-- public/mark-yellow.svg -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" role="img" aria-label="Super Coding mark">
  <rect width="64" height="64" rx="6" fill="#FFD000"/>
  <path d="M8 8H56L49 14L56 20H22V26H56V56H8L15 50L8 44H42V38H8Z" fill="#111111"/>
</svg>
```

```svg
<!-- public/mark-dark.svg -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" role="img" aria-label="Super Coding mark dark">
  <rect width="64" height="64" rx="6" fill="#111111"/>
  <path d="M8 8H56L49 14L56 20H22V26H56V56H8L15 50L8 44H42V38H8Z" fill="#FFD000"/>
</svg>
```

```svg
<!-- public/favicon.svg -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" role="img" aria-label="Super Coding favicon">
  <rect width="16" height="16" rx="2" fill="#FFD000"/>
  <path d="M2 1H15L13 3L15 5H6V7H14V15H1L3 13L1 11H10V9H2Z" fill="#111111"/>
</svg>
```

### Locked F2 Tokens and Typography

Apply locked F2 tokens from `supercoding@latest/tokens.css` rev 36 in `src/layouts/Layout.astro` (or built CSS):
- Light: `--sc-bg: #FFFFFF`, `--sc-surface: #F6F5F0`, `--sc-border: #DFDFD8`, `--sc-ink: #111111`, `--sc-muted: #52524E`.
- Dark: `--sc-bg-dark: #111111`, `--sc-surface-dark: #1A1A18`, `--sc-border-dark: #2E2E2A`, `--sc-ink-dark: #F6F5F0`, `--sc-muted-dark: #A8A8A0`.
- Accents: `--sc-yellow: #FFD000` strictly for marks, primary CTAs (`#111111` ink), and `4px` left blockquote accents (never body text on white or full-page yellow walls); `--sc-ochre: #7A5800` for small yellow-family labels on white.
- Fonts loaded from Google Fonts with system fallbacks: `Bricolage Grotesque` (600, 700, 800) display, `DM Sans` (400, 500, 600, 700) body (`17px` / `1.65`, `65ch` measure), `DM Mono` (400, 500) code and labels.
- Radii `4px` to `10px`; hairline `1px` borders.
- Keep visually distinct from Kogen: never use `#CF4519`, `IBM Plex Sans`, `#2454D6`, or Kogen product branding.

### Copy, Sections, and Metadata

- Tagline: `Vibe coding, matured. Software engineering, upgraded.`
- Present Super Coding as an independent open engineering movement and weekly dispatch for developers shipping software with coding agents (Claude Code, Codex, Antigravity, Kogen, and others) via clear specs, repeatable checks, and reviewable commits. Not a Kogen product page or sales funnel.
- Plain peer-engineer prose: zero em dashes, zero exclamation marks, zero AI hype adjectives, zero invented prices or legal claims.
- Weekly dispatch and waitlist form: `<form action="/api/waitlist" method="post" id="waitlist-form">` with `type="email"`, `name="email"`, `required`, primary `#FFD000` submit button (`#111111` ink), and inline `role="status"` region for the follow-up API item.
- Link to YouTube `https://www.youtube.com/@supercodingorg` (`@supercodingorg`).
- Footer containing `Optimum Tech, LLC` and `almir@optimum.ba`.
- Open Graph and canonical meta tags (`https://supercoding.org/`) in `src/layouts/Layout.astro`.
- Static discovery files:
  - `public/robots.txt` allowing all crawlers and pointing to `https://supercoding.org/sitemap.xml`.
  - `public/sitemap.xml` listing `https://supercoding.org/`.
  - `public/llms.txt` with a concise summary, tagline, YouTube link (`https://www.youtube.com/@supercodingorg`), and `almir@optimum.ba`, referencing `https://supercoding.org`.

### Starter Removals and Protected Files

- Do not modify `package.json` or `spec/check.sh` (protected by `.kogen/project.yaml`).
- Remove unused `src/components/Welcome.astro`.
- Update `spec/app.feature` and `spec/app.spec.test.mjs` (which currently asserts built `index.html` contains `Astro`) to test the real Super Coding landing page so `sh spec/check.sh` and `npm run build` exit 0.

## Decisions
- Replace the starter page and layout in Astro with the locked F2 static landing and manifesto site while keeping package.json and spec/check.sh unchanged (decision: D1, round 1) (constraint: Do not modify package.json or spec/check.sh) (constraint: Remove unused src/components/Welcome.astro) (evidence: .kogen/project.yaml; package.json; spec/check.sh; src/layouts/Layout.astro; src/pages/index.astro) (source: request)
- Serve the locked Swallowtail S SVGs and static discovery files from public/ so Astro copies them verbatim into dist/ (decision: D2, round 1) (constraint: Write exact locked SVGs to public/mark-yellow.svg, public/mark-dark.svg, and public/favicon.svg) (constraint: Write public/robots.txt, public/sitemap.xml, and public/llms.txt referencing https://supercoding.org) (evidence: public/favicon.svg; astro.config.mjs) (source: request)
- Update spec/app.feature and spec/app.spec.test.mjs to verify the Super Coding landing page under the existing configured spec check sh spec/check.sh (decision: D3, round 1) (constraint: Keep sh spec/check.sh exiting 0 with updated spec/app.feature and spec/app.spec.test.mjs) (evidence: spec/check.sh; spec/app.feature; spec/app.spec.test.mjs; spec/README.md; .kogen/project.yaml) (source: request)
- Load @cucumber/cucumber in ESM acceptance step files via createRequire(import.meta.url) so NODE_PATH resolution works under package.json type module (decision: D4, round 1) (constraint: Use ESM syntax with createRequire in features/steps/supercoding-f2-landing-site__site.js) (evidence: package.json; .kogen/project.yaml) (assumption: Verified locally that Node createRequire includes NODE_PATH in module resolution paths) (source: request)

## Source comparison
- Acceptance item 1 (`npm run build` emitting `dist/index.html` with `Vibe coding, matured. Software engineering, upgraded.`, `action="/api/waitlist"`, `https://www.youtube.com/@supercodingorg`, `Optimum Tech, LLC`, `almir@optimum.ba`, without `Astro Basics`): addressed in `acceptance.feature` Scenario 1 and `intent.md`.
- Acceptance item 2 (`dist/index.html` or built CSS defining `#FFD000`, `#7A5800`, `#F6F5F0`, `#111111`, `Bricolage Grotesque`, `DM Sans`, `DM Mono`, excluding `#CF4519`, `#2454D6`, `IBM Plex Sans`): addressed in `acceptance.feature` Scenario 2 and `intent.md`.
- Acceptance item 3 (`dist/mark-yellow.svg`, `dist/mark-dark.svg`, `dist/favicon.svg` matching locked Swallowtail S SVGs): addressed in `acceptance.feature` Scenario 3 and `intent.md`.
- Acceptance item 4 (`dist/robots.txt`, `dist/sitemap.xml`, `dist/llms.txt` existing, non-empty, referencing `https://supercoding.org`): addressed in `acceptance.feature` Scenario 4 and `intent.md`.
- Acceptance item 5 (`sh spec/check.sh` exiting 0 with updated `spec/app.feature` and `spec/app.spec.test.mjs`): addressed by the existing configured `spec` check in `.kogen/project.yaml`, `## Tests`, and `intent.md` (superseding the starter `Astro` assertion).
- Removal of unused `src/components/Welcome.astro`: addressed in `## One-time proofs` and `intent.md`.
- Protected files `package.json` and `spec/check.sh`: left unmodified per `.kogen/project.yaml`.

## One-time proofs
- Welcome starter component removed: `test ! -e src/components/Welcome.astro`

## Tests
- Built landing page renders tagline, manifesto copy, waitlist form, YouTube link, footer, and canonical and Open Graph metadata without starter markup: verify built output over HTTP in acceptance scenario and update spec/app.spec.test.mjs (scenario)
- Built HTML and CSS define locked F2 design tokens and Google Fonts without Kogen branding or colors: verify built output over HTTP in acceptance scenario (scenario)
- Locked Swallowtail S SVG assets are emitted verbatim to dist/mark-yellow.svg, dist/mark-dark.svg, and dist/favicon.svg: verify exact SVG responses over HTTP in acceptance scenario (scenario)
- Static discovery files dist/robots.txt, dist/sitemap.xml, and dist/llms.txt exist, are non-empty, and reference https://supercoding.org: verify discovery file responses over HTTP in acceptance scenario (scenario)
- Living specification check sh spec/check.sh exits 0 against the updated landing page: update spec/app.feature and spec/app.spec.test.mjs and run configured spec check (existing)

## Feasibility
- none

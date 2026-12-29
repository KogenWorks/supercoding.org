# Serve site fonts locally with Fontsource

Slug: serve-the-fonts-from-the-site-v2
Model: not applicable — static asset and CSP header change with no state machine
Acceptance:
- .kogen/intents/serve-the-fonts-from-the-site-v2/acceptance.feature
- features/steps/serve-the-fonts-from-the-site-v2__fonts.js

Serve `Bricolage Grotesque`, `DM Sans`, and `DM Mono` from the site itself using `@fontsource` npm packages instead of loading them from `fonts.googleapis.com` and `fonts.gstatic.com`.

Add the three packages to `package.json` via Kogen's protected replacement file `.kogen/intents/serve-the-fonts-from-the-site-v2/protected-changes.json`, inserting these exact three lines before the `"astro"` line under `dependencies` while keeping every other byte including the missing trailing newline:

```text
    "@fontsource/bricolage-grotesque": "^6.0.2",
    "@fontsource/dm-mono": "^6.0.0",
    "@fontsource/dm-sans": "^6.0.1",
```

Kogen applies the `package.json` replacement before the builder starts. During Build, run `npm install --no-audit --no-fund` so npm installs the packages and updates `package-lock.json`; do not edit `package-lock.json` by hand.

In `src/layouts/Layout.astro`, import only the font weights used today (`Bricolage Grotesque` 600, 700, 800; `DM Sans` 400, 500, 600, 700; `DM Mono` 400, 500), keep the `--sc-font-*` CSS family names as `Bricolage Grotesque`, `DM Sans`, and `DM Mono`, and remove the two Google Fonts `preconnect` links and the Google Fonts stylesheet link.

In `public/_headers`, remove both Google font hosts from `font-src` and `style-src` while keeping every other directive and header unchanged. Leave layout, copy, colours, the waitlist form, Plausible, and earlier Intents unchanged.

The repository root verification commands for this change are:
- `! grep -rqE 'fonts\.(googleapis|gstatic)' src public`
- `npm run build && test -n "$(find dist -name '*.woff2' | head -n 1)" && ! grep -rqE 'fonts\.(googleapis|gstatic)' dist`

## Decisions
- Replace Google Fonts links in src/layouts/Layout.astro with self-hosted @fontsource weight imports for Bricolage Grotesque 600 700 800, DM Sans 400 500 600 700, and DM Mono 400 500 (decision: D1, round 1) (constraint: Remove the two Google Fonts preconnect links and stylesheet link from src/layouts/Layout.astro) (constraint: Keep --sc-font-* family names as Bricolage Grotesque, DM Sans, and DM Mono) (evidence: src/layouts/Layout.astro) (source: request)
- Declare @fontsource dependencies in package.json via .kogen/intents/serve-the-fonts-from-the-site-v2/protected-changes.json and update package-lock.json with npm install --no-audit --no-fund during Build (decision: D2, round 1) (constraint: Add exact lines for @fontsource/bricolage-grotesque ^6.0.2, @fontsource/dm-mono ^6.0.0, and @fontsource/dm-sans ^6.0.1 before astro in package.json preserving all other bytes including no trailing newline) (constraint: Do not edit package-lock.json by hand) (evidence: package.json) (source: request)
- Remove https://fonts.gstatic.com from font-src and https://fonts.googleapis.com from style-src in public/_headers (decision: D3, round 1) (constraint: Keep every other CSP directive and HTTP header in public/_headers unchanged) (evidence: public/_headers) (source: request)
- Defer controls.json because @fontsource packages cannot be installed during Shape while package.json is protected (decision: D4, round 1) (constraint: Omit correct in controls.json and list every scenario in acceptance.feature under unproven with needs package.json) (evidence: package.json) (source: request)

## Source comparison
- Addressed: Replace Google Fonts in `src/layouts/Layout.astro` with self-hosted `@fontsource` imports for `Bricolage Grotesque` (600, 700, 800), `DM Sans` (400, 500, 600, 700), and `DM Mono` (400, 500); keep `--sc-font-*` family names unchanged; remove both preconnect links and the stylesheet link.
- Addressed: Provide `.kogen/intents/serve-the-fonts-from-the-site-v2/protected-changes.json` adding `"@fontsource/bricolage-grotesque": "^6.0.2",`, `"@fontsource/dm-mono": "^6.0.0",`, and `"@fontsource/dm-sans": "^6.0.1",` before `"astro"` in `package.json` while keeping every other byte including the missing trailing newline; Build runs `npm install --no-audit --no-fund` to update `package-lock.json`.
- Addressed: Remove both Google hosts from `font-src` and `style-src` in `public/_headers` while preserving every other directive and header.
- Addressed: Defer `controls.json` omitting `correct` and listing every scenario under `unproven` with `needs` set to `package.json`.
- Addressed: Cover both acceptance commands (`! grep -rqE 'fonts\.(googleapis|gstatic)' src public` and `npm run build && test -n "$(find dist -name '*.woff2' | head -n 1)" && ! grep -rqE 'fonts\.(googleapis|gstatic)' dist`) and the requested weights, family names, and CSP directives in `acceptance.feature`.
- Preserved unchanged: layout, copy, colours, waitlist form, Plausible analytics, and earlier Intents.

## Tests
- No Google font hosts remain in src or public and public/_headers keeps all other headers and CSP directives: verify source files, --sc-font-* family names, and public/_headers CSP in spec/app.spec.test.mjs and acceptance.feature (integration)
- Built site bundles self-hosted woff2 fonts for the requested weights only and contains no Google font hosts: verify dist woff2 assets, @font-face weights, and absence of Google font hosts in spec/app.spec.test.mjs and acceptance.feature (integration)
- Existing waitlist page, privacy page, 404 page, waitlist API, and static assets remain unchanged: run existing spec/app.spec.test.mjs via sh spec/check.sh (existing)

## Feasibility
- none

# Add privacy page and footer polish

Slug: supercoding-privacy-page-and-footer-polish
Model: not applicable — static pages have no state
Acceptance:
- .kogen/intents/supercoding-privacy-page-and-footer-polish/acceptance.feature
- features/steps/supercoding-privacy-page-and-footer-polish__steps.js
- features/steps/supercoding-privacy-page-and-footer-polish__browser/journey.mjs

At `KogenWorks/supercoding.org` `main` (`e84f5ab`) the home page collects subscriber emails through `/api/waitlist`, but `/privacy/` returns `404`, the footer has no Privacy link and separates items with `/`, and the unused Astro starter assets remain.

1. Add `src/pages/privacy.astro`, rendered inside `src/layouts/Layout.astro` with `title="Privacy - Super Coding"` and `canonicalUrl="https://supercoding.org/privacy/"`, using the same site header and footer structure as `src/pages/index.astro` and exactly the closed body copy below.
2. In the footers of `src/pages/index.astro` and `src/pages/privacy.astro`, add `<a href="/privacy/">Privacy</a>` and replace the `/` separators between footer items with middle dots (`·`).
3. Add `https://supercoding.org/privacy/` to `public/sitemap.xml`.
4. Delete the unused `src/assets/astro.svg` and `src/assets/background.svg`.
5. Update `spec/app.feature` and `spec/app.spec.test.mjs` so that `sh spec/check.sh` verifies that `dist/privacy/index.html` is emitted with `Optimum Tech, LLC` and `almir@optimum.ba`, and that `dist/index.html` links `/privacy/` with `·` separators.
6. Do not modify `package.json`, `spec/check.sh` or the CSP headers (CSP is tracked under an existing issue).

`npm run build && sh spec/check.sh` passes cleanly. `dist/privacy/index.html` contains `Optimum Tech, LLC`, `Resend`, `Plausible Analytics` and `almir@optimum.ba`. The `dist/index.html` footer contains `href="/privacy/"`.

Body copy, between the marker lines:

--- BEGIN PRIVACY COPY ---
# Privacy

Super Coding is operated by Optimum Tech, LLC.

Email addresses submitted through the weekly dispatch form are stored with Resend solely to send the Super Coding weekly dispatch.

Plausible Analytics measures aggregate site traffic without tracking cookies or cross-site identifiers.

To unsubscribe or request deletion of your email address, email almir@optimum.ba.
--- END PRIVACY COPY ---

## Decisions
- The privacy page's `<main>` holds the closed body copy and nothing else: "Privacy" as the only `h1`, then the four paragraphs word for word; the site header and footer are the only other visible content. (decision: D1, round 1) (evidence: src/pages/index.astro) (source: request)
- In both footers the Privacy link comes last, after llms.txt, and the items are separated by `<span aria-hidden="true">·</span>`, with no ` / ` separator between footer links; the footer of `src/pages/404.astro` stays unchanged. (decision: D3, round 1) (evidence: src/pages/index.astro; src/pages/404.astro) (assumption: confirm that Privacy goes last and that the 404 footer keeps its slashes and gets no Privacy link) (source: request)
- The build test in `spec/app.spec.test.mjs` keeps building into its own temporary output directory with `node_modules/.bin/astro` and checks `privacy/index.html` and `index.html` there, so `sh spec/check.sh` does not depend on an earlier build. (decision: D5, round 1) (evidence: spec/app.spec.test.mjs; spec/check.sh) (source: request)
- `dist/privacy/index.html` exists and has zero em dashes (`—`) and zero exclamation marks (`!`), so the HTML comment in `src/layouts/Layout.astro` that reaches that page is removed. (decision: D6, round 1) (evidence: src/layouts/Layout.astro) (assumption: open limit: the `<!doctype html>` declaration that a valid HTML page needs contains a `!`) (revises: D4 because the request does not exempt HTML comments) (source: request)
- The privacy page's header and footer render as those of `src/pages/index.astro`, and its header section links lead to the home page sections, as on `src/pages/404.astro`; whether the markup is repeated or shared is left to the Build. (decision: D7, round 1) (evidence: src/pages/index.astro; src/pages/404.astro) (revises: D2 because requiring duplicated markup would rule out a correct shared component) (source: request)

## Source comparison
- addressed: `src/pages/privacy.astro`, `src/layouts/Layout.astro`, title, canonical URL, closed copy, header and footer; D1, D7 and the journey scenario.
- addressed: `<a href="/privacy/">Privacy</a>` and `·` separators on the home and privacy footers; D3 and the footer scenario. The `404` page footer is not named by the request and is not changed.
- addressed: `https://supercoding.org/privacy/` in `public/sitemap.xml`; the sitemap scenario.
- addressed: deletion of `src/assets/astro.svg` and `src/assets/background.svg`; one-time proof below.
- addressed: `spec/app.feature`, `spec/app.spec.test.mjs`, `sh spec/check.sh`, `dist/privacy/index.html`, `dist/index.html`; D5 and the spec check scenario.
- addressed: `package.json`, `spec/check.sh` and the CSP headers in `public/_headers` stay unchanged.
- addressed: zero em dashes and zero exclamation marks in `dist/privacy/index.html`; D6 and the first scenario.
- superseded: the request names `e84f5ab`; the checkout has a later commit with `public/_headers`, which this change leaves as it is.

## Tests
- The build emits `privacy/index.html` with `Optimum Tech, LLC` and `almir@optimum.ba`, and `sh spec/check.sh` fails without them: update the build test in `spec/app.spec.test.mjs` and describe it in `spec/app.feature` (integration)
- `index.html` links `/privacy/` with `·` separators, and `sh spec/check.sh` fails without the link or with `/` separators: the same build test (integration)
- The home footer Privacy link leads by keyboard to the closed copy, with its title, canonical URL, header and footer: A visitor opens the privacy page from the home footer (scenario)
- Both footers link Privacy and use middle dots: Both footers link the privacy page and use middle dots (scenario)
- The privacy page has no em dash and no exclamation mark: The documented build and spec check pass and emit the privacy page (scenario)
- The sitemap lists the privacy page: The sitemap lists the privacy page (scenario)
- The waitlist API keeps its behavior: the waitlist API tests in `spec/app.spec.test.mjs` (existing)

## Proof size
One small Chrome driver is needed: no existing step of this Intent can press keys or compare the rendered header and footer. The spec check scenario wraps the Astro binary in a scratch copy to alter the build output, so it does not depend on how the build test is written.

## One-time proofs
- starter assets removed: `test ! -e src/assets/astro.svg && test ! -e src/assets/background.svg`

## Feasibility
- none

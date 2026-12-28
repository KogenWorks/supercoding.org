# Fix soft 404 responses

Slug: fix-soft-404-responses
Model: not applicable — the request is the whole contract
Acceptance:

## Feasibility

- none

## Source comparison

- addressed: the request below is the whole contract, quoted unchanged.

## Request

Problem:
Unknown paths on supercoding.org (including /.well-known/security.txt, /login, /admin, /nonexistent-test-page-xyz) return HTTP 200 with index.html instead of HTTP 404 because the Astro static build does not emit a 404.html page.

Need:
Add src/pages/404.astro (using src/layouts/Layout.astro) so Astro generates dist/404.html and Cloudflare Pages serves HTTP 404 for unknown paths.

Acceptance:
- `npm run build` produces `dist/404.html`.
- Live/preview requests to `/nonexistent-test-page-xyz` and `/.well-known/security.txt` return HTTP 404 instead of 200.

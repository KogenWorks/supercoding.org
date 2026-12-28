# Add seo social metadata

Slug: add-seo-social-metadata
Model: not applicable — the request is the whole contract
Acceptance:

## Feasibility

- none

## Source comparison

- addressed: the request below is the whole contract, quoted unchanged.

## Request

Problem:
supercoding.org is missing <meta property="og:image">, <script type="application/ld+json"> (WebSite/Organization), and /sitemap.xml.

Need:
1. Add og:image metadata to src/layouts/Layout.astro (pointing to a valid static asset in public/).
2. Add JSON-LD WebSite/Organization structured data in src/layouts/Layout.astro.
3. Configure @astrojs/sitemap (or static sitemap.xml) in astro.config.mjs so `npm run build` emits `dist/sitemap-index.xml` / `dist/sitemap.xml`.

Acceptance:
- `npm run build` emits `dist/index.html` containing `og:image` and `application/ld+json`.
- `npm run build` emits a valid sitemap XML file in `dist/`.

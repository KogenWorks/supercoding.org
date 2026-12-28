# Add plausible analytics

Slug: add-plausible-analytics
Model: not applicable — the request is the whole contract
Acceptance:

## Feasibility

- none

## Source comparison

- addressed: the request below is the whole contract, quoted unchanged.

## Request

**Problem**
`supercoding.org` (`src/layouts/Layout.astro`) does not include the Plausible analytics script.

**Need**
Add the Plausible analytics snippet inside `<head>` of `src/layouts/Layout.astro`:
```html
<!-- Privacy-friendly analytics by Plausible -->
<script async src="https://plausible.io/js/pa-yvnm6AjcUCq_aI0LiwDjf.js"></script>
<script>
  window.plausible=window.plausible||function(){(plausible.q=plausible.q||[]).push(arguments)},plausible.init=plausible.init||function(i){plausible.o=i||{}};
  plausible.init({ outboundLinks: true })
</script>
```

**Acceptance**
- `rg -n "pa-yvnm6AjcUCq_aI0LiwDjf" src/` exits 0 and matches `src/layouts/Layout.astro`.
- `rg -n "outboundLinks: true" src/` exits 0 and matches `src/layouts/Layout.astro`.
- `npm run build` succeeds.

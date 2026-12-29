Feature: Self-hosted fonts for supercoding.org
  This feature verifies that supercoding.org serves Bricolage Grotesque, DM Sans, and DM Mono from the site itself with no references to Google Fonts hosts.

  Scenario: Source files and headers remove Google Fonts hosts while keeping font families and CSP directives
    Given serve-the-fonts-from-the-site-v2: the repository checkout is ready
    Then serve-the-fonts-from-the-site-v2: no Google font host appears in "src" or "public"
    And serve-the-fonts-from-the-site-v2: "src/layouts/Layout.astro" keeps the --sc-font-* family names "Bricolage Grotesque", "DM Sans", and "DM Mono"
    And serve-the-fonts-from-the-site-v2: "public/_headers" removes Google font hosts from font-src and style-src while keeping all other headers and directives

  Scenario: Built site bundles only the requested self-hosted font weights with no Google font hosts
    Given serve-the-fonts-from-the-site-v2: the site is built with npm run build
    Then serve-the-fonts-from-the-site-v2: dist contains bundled woff2 font files and no Google font host
    And serve-the-fonts-from-the-site-v2: built CSS declares @font-face rules only for "Bricolage Grotesque" 600 700 800, "DM Sans" 400 500 600 700, and "DM Mono" 400 500

Feature: Super Coding F2 static landing and manifesto site
  This feature verifies that building the Astro site emits the locked F2 Super Coding
  manifesto landing page, brand SVG assets, design tokens, and static discovery files
  without the default Astro starter markup or Kogen styling.

  Scenario: Built landing page renders the manifesto copy, waitlist form, YouTube link, footer, and metadata
    Given supercoding-f2-landing-site: the Astro project is built and served over HTTP
    Then supercoding-f2-landing-site: the landing page contains the tagline, YouTube link, and footer without starter markup
    And supercoding-f2-landing-site: the landing page includes the waitlist form and status region
    And supercoding-f2-landing-site: the landing page head includes canonical, Open Graph, and favicon metadata

  Scenario: Built site styles define locked F2 design tokens and fonts without Kogen tokens
    Given supercoding-f2-landing-site: the Astro project is built and served over HTTP
    Then supercoding-f2-landing-site: the built styles define the locked F2 tokens and fonts
    And supercoding-f2-landing-site: the built styles exclude Kogen colors and fonts

  Scenario: Built site emits the locked Swallowtail S SVG brand assets
    Given supercoding-f2-landing-site: the Astro project is built and served over HTTP
    Then supercoding-f2-landing-site: the locked Swallowtail S SVG assets are served verbatim

  Scenario: Built site emits robots.txt, sitemap.xml, and llms.txt discovery files
    Given supercoding-f2-landing-site: the Astro project is built and served over HTTP
    Then supercoding-f2-landing-site: the static discovery files are served and reference "https://supercoding.org"

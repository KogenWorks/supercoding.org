Feature: Home page
  Scenario: Astro builds the Super Coding F2 landing page
    When the site is built
    Then index.html is emitted with the Super Coding manifesto, waitlist form, SEO social metadata, JSON-LD structured data, brand assets, discovery files, and the _headers security rules
    And 404.html is emitted for unknown paths

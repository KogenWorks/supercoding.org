Feature: Home page
  Scenario: Astro builds the Super Coding F2 landing page
    When the site is built
    Then index.html is emitted with the Super Coding manifesto, waitlist form, SEO social metadata, JSON-LD structured data, brand assets, discovery files, and the _headers security rules
    And 404.html is emitted for unknown paths
    And privacy/index.html is emitted as the privacy page, naming Optimum Tech, LLC and almir@optimum.ba
    And the index.html footer links /privacy/ and separates its items with middle dots

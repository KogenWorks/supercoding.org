Feature: Home page
  Scenario: Astro builds the Super Coding F2 landing page
    When the site is built
    Then index.html is emitted with the Super Coding manifesto, waitlist form, SEO social metadata, JSON-LD structured data, brand assets, discovery files, and the _headers security rules
    And 404.html is emitted for unknown paths
    And privacy/index.html is emitted as the privacy page, with the approved copy naming Optimum Tech, LLC and almir@optimum.ba, and without Plausible analytics
    And the index.html waitlist form is followed by the notice "We only use your email for Super Coding updates. Privacy" linking to /privacy/
    And the Organization structured data publishes almir@optimum.ba and not hello@supercoding.org
    And the index.html footer links /privacy/ and separates its items with middle dots

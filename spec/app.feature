Feature: Waitlist page
  Scenario: Astro builds the Super Coding single-screen waitlist page
    When the site is built
    Then index.html is emitted as a single-screen waitlist page with only the header brand link, hero heading, first hero lead sentence, waitlist form, privacy notice, footer Privacy link, SEO social metadata, JSON-LD structured data, brand assets, discovery files, and the _headers security rules
    And 404.html is emitted for unknown paths without header navigation
    And privacy/index.html is emitted as the privacy page without header navigation or section anchor links, with the approved copy naming Optimum Tech, LLC and almir@optimum.ba, and without Plausible analytics
    And the index.html waitlist form is followed by the notice "We only use your email for Super Coding updates. Privacy" linking to /privacy/
    And the Organization structured data publishes almir@optimum.ba and not hello@supercoding.org
    And the index.html and privacy/index.html footers link only to /privacy/ with text "Privacy"

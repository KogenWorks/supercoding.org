Feature: Reduce site to a single-screen waitlist page
  This feature verifies that supercoding.org builds as a single-screen waitlist page and that shared navigation and footer removals apply cleanly to the privacy and 404 pages.

  Scenario: Home page builds as a single-screen waitlist page
    When reduce-the-site-to-a-waitlist-page: the site is built with Astro
    Then reduce-the-site-to-a-waitlist-page: the home page body contains only the waitlist text "Super Coding Vibe coding, matured. Software engineering, upgraded. Super Coding is an independent open engineering movement and weekly dispatch for developers shipping production software with coding agents. Email address Subscribe We only use your email for Super Coding updates. Privacy Privacy"
    And reduce-the-site-to-a-waitlist-page: the home page body links are exactly "/ /privacy/ /privacy/"
    And reduce-the-site-to-a-waitlist-page: the home page body has one waitlist form posting to "/api/waitlist" with email input, placeholder "engineer@company.com", Subscribe button, status region, and submit script

  Scenario: Privacy page keeps its copy with the reduced header and footer
    When reduce-the-site-to-a-waitlist-page: the site is built with Astro
    Then reduce-the-site-to-a-waitlist-page: "privacy/index.html" has no section anchor links and no nav landmark
    And reduce-the-site-to-a-waitlist-page: "privacy/index.html" has a footer whose only link is "/privacy/" with text "Privacy"
    And reduce-the-site-to-a-waitlist-page: "privacy/index.html" preserves the privacy copy "The data controller is Optimum Tech, LLC."

  Scenario: 404 page drops its nav while keeping its error content
    When reduce-the-site-to-a-waitlist-page: the site is built with Astro
    Then reduce-the-site-to-a-waitlist-page: "404.html" has no section anchor links and no nav landmark
    And reduce-the-site-to-a-waitlist-page: "404.html" preserves "HTTP 404", "Page not found.", and a home link "/"

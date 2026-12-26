Feature: Resend waitlist API endpoint and landing page form submission
  This feature verifies the Cloudflare Pages Function waitlist endpoint, the environment
  variable template, and the inline client-side waitlist form submission on the built
  Super Coding landing page.

  Scenario: Waitlist function accepts valid JSON, URL-encoded, and multipart email submissions
    Given supercoding-resend-waitlist-api: a stubbed fetch environment with configured Resend credentials
    When supercoding-resend-waitlist-api: valid emails are posted as JSON, URL-encoded form, and multipart form data
    Then supercoding-resend-waitlist-api: every valid submission returns HTTP 200 with ok true and posts the trimmed email to the Resend contacts endpoint

  Scenario: Waitlist function rejects missing or malformed emails without calling fetch
    Given supercoding-resend-waitlist-api: a stubbed fetch environment with configured Resend credentials
    When supercoding-resend-waitlist-api: missing, blank, and malformed email requests are posted
    Then supercoding-resend-waitlist-api: every invalid submission returns HTTP 400 with ok false and an error message without calling fetch

  Scenario: Waitlist function returns 503 when Resend configuration is missing or blank
    Given supercoding-resend-waitlist-api: a stubbed fetch environment without Resend credentials
    When supercoding-resend-waitlist-api: a valid email is posted with missing or blank Resend environment variables
    Then supercoding-resend-waitlist-api: each unconfigured submission returns HTTP 503 with ok false and an error message without calling fetch

  Scenario: Waitlist function handles upstream Resend errors and network failures without leaking secrets
    Given supercoding-resend-waitlist-api: a stubbed fetch environment that simulates upstream failure and network error
    When supercoding-resend-waitlist-api: a valid email is posted during an upstream error and a network failure
    Then supercoding-resend-waitlist-api: each failure returns a clean JSON error with ok false and never leaks the API key

  Scenario: Environment template documents Resend variables without real secrets
    Given supercoding-resend-waitlist-api: the repository root is ready for inspection
    Then supercoding-resend-waitlist-api: the environment template documents RESEND_API_KEY and RESEND_AUDIENCE_ID without real secrets

  Scenario: Landing page waitlist form submits over JSON without reloading and updates status copy
    Given supercoding-resend-waitlist-api: the Astro site is built and served over HTTP with a controllable waitlist API
    When supercoding-resend-waitlist-api: a visitor submits the waitlist form from the landing page for both success and error responses
    Then supercoding-resend-waitlist-api: the form posts JSON without reloading, disables the button while in flight, updates the status region with clean copy, and re-enables the button

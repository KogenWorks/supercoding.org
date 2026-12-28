Feature: Baseline security headers for supercoding.org
  This feature checks the headers that the built site ships and the way the page behaves under them.
  The browser is offline: Plausible, Google Fonts and the waitlist endpoint are answered by stubs.

  Scenario: The build ships the baseline security headers
    Given supercoding-security-headers: the site is built with npm run build
    Then supercoding-security-headers: dist/_headers is a copy of public/_headers
    And supercoding-security-headers: the built rules serve "/" with these headers:
      | header                    | pattern                           |
      | X-Frame-Options           | ^(DENY\|SAMEORIGIN)$              |
      | X-Content-Type-Options    | ^nosniff$                         |
      | Referrer-Policy           | ^strict-origin-when-cross-origin$ |
      | Strict-Transport-Security | max-age=[1-9]                     |
      | Permissions-Policy        | \S                                |
    And supercoding-security-headers: the built rules serve "/404" with these headers:
      | header                  | pattern                |
      | X-Frame-Options         | ^(DENY\|SAMEORIGIN)$   |
      | Content-Security-Policy | frame-ancestors 'none' |
    And supercoding-security-headers: the policy on "/" sets frame-ancestors to "'none'"
    And supercoding-security-headers: the policy on "/" allows these sources:
      | directive   | source               |
      | script-src  | 'self'               |
      | script-src  | 'unsafe-inline'      |
      | script-src  | https://plausible.io |
      | style-src   | 'self'               |
      | style-src   | 'unsafe-inline'      |
      | connect-src | 'self'               |
      | connect-src | https://plausible.io |
      | form-action | 'self'               |
      | font-src    | 'self'               |
      | font-src    | data:                |
      | img-src     | 'self'               |
      | img-src     | data:                |

  Scenario: A visitor joins the dispatch while the policy is enforced
    Given supercoding-security-headers: the site is built with npm run build
    When supercoding-security-headers: a visitor opens the built home page in Chrome and subscribes "visitor@example.com"
    Then supercoding-security-headers: a page on another origin cannot frame the home page
    And supercoding-security-headers: Chrome reports no Content Security Policy violation
    And supercoding-security-headers: the visitor sees "You are on the list. Expect one concise issue per week."
    And supercoding-security-headers: /api/waitlist receives the address from the page script and from a native form post
    And supercoding-security-headers: Plausible sends an event and the web font file is requested
    And supercoding-security-headers: the Subscribe button is painted "rgb(255, 208, 0)"

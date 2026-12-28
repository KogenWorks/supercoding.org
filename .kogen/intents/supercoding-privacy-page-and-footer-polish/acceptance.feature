Feature: Privacy page and footer polish
  This feature gives the waitlist a privacy page reachable from the footer, with
  middle dot separators. The unused files src/assets/astro.svg and
  src/assets/background.svg are removed too; their absence is a one-time proof.

  Scenario: The documented build and spec check pass and emit the privacy page
    When supercoding-privacy-page-and-footer-polish: the documented command "npm run build && sh spec/check.sh" runs from a clean build output
    Then supercoding-privacy-page-and-footer-polish: the command succeeds
    And supercoding-privacy-page-and-footer-polish: the built file "dist/privacy/index.html" contains:
      | Optimum Tech, LLC   |
      | Resend              |
      | Plausible Analytics |
      | almir@optimum.ba    |
    And supercoding-privacy-page-and-footer-polish: the built privacy page has no em dash and no exclamation mark

  Scenario: A visitor opens the privacy page from the home footer
    Given supercoding-privacy-page-and-footer-polish: the site is built
    Then supercoding-privacy-page-and-footer-polish: keyboard activation of the home footer link "Privacy" shows a privacy page reading exactly:
      """
      Privacy
      Super Coding is operated by Optimum Tech, LLC.
      Email addresses submitted through the weekly dispatch form are stored with Resend solely to send the Super Coding weekly dispatch.
      Plausible Analytics measures aggregate site traffic without tracking cookies or cross-site identifiers.
      To unsubscribe or request deletion of your email address, email almir@optimum.ba.
      """
    And supercoding-privacy-page-and-footer-polish: that page has the title "Privacy - Super Coding" and the canonical URL "https://supercoding.org/privacy/"
    And supercoding-privacy-page-and-footer-polish: that page has the same header and footer as the home page

  Scenario: Both footers link the privacy page and use middle dots
    Given supercoding-privacy-page-and-footer-polish: the site is built
    Then supercoding-privacy-page-and-footer-polish: the footer of the "home" page links "Privacy" to "/privacy/"
    And supercoding-privacy-page-and-footer-polish: the footer items of the "home" page are separated only by "·"
    And supercoding-privacy-page-and-footer-polish: the footer of the "privacy" page links "Privacy" to "/privacy/"
    And supercoding-privacy-page-and-footer-polish: the footer items of the "privacy" page are separated only by "·"

  Scenario: The sitemap lists the privacy page
    Given supercoding-privacy-page-and-footer-polish: the site is built
    Then supercoding-privacy-page-and-footer-polish: "public/sitemap.xml" lists these locations:
      | https://supercoding.org/         |
      | https://supercoding.org/privacy/ |

  Scenario: The spec check guards the privacy page and footer
    Given supercoding-privacy-page-and-footer-polish: a scratch copy of the checkout whose site build can be altered
    Then supercoding-privacy-page-and-footer-polish: "sh spec/check.sh" passes there and fails for each of these faulty builds:
      | no privacy page                        |
      | privacy page without Optimum Tech, LLC |
      | privacy page without almir@optimum.ba  |
      | home page without a link to /privacy/  |
      | home footer separated by slashes       |
    And supercoding-privacy-page-and-footer-polish: "spec/app.feature" describes the privacy page

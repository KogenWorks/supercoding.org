# Privacy copy and waitlist notice

Slug: privacy-copy-and-waitlist-notice
Model: not applicable — the request is the whole contract
Acceptance:

## Feasibility

- none

## Source comparison

- addressed: the request below is the whole contract, quoted unchanged.

## Request

### privacy-copy-and-waitlist-notice

### Problem

On main (`84f64c3`), `/privacy/` and the footer Privacy link exist, yet three gaps remain: the waitlist form has no privacy notice beneath it, `/privacy/` copy differs from the approved notice and loads Plausible analytics, and Organization structured data publishes `hello@supercoding.org` instead of `almir@optimum.ba`.

### Need

- Add a one-line notice directly under the waitlist form reading `We only use your email for Super Coding updates. Privacy`, with `Privacy` linking to `/privacy/` (or `/privacy`).
- Replace the `/privacy/` body copy with these three paragraphs verbatim, and do not load Plausible analytics on `/privacy/`:

> This notice covers the public website at supercoding.org. The data controller is Optimum Tech, LLC. If you have questions about privacy, email almir@optimum.ba.
>
> Hosting and analytics: Cloudflare Pages hosts this website. Cloudflare receives the network information needed to deliver pages and protect the site. The site uses Plausible for website analytics; the Privacy page does not load analytics.
>
> Waitlist: Email addresses submitted on the waitlist form are stored in Resend solely to send Super Coding launch and editorial updates. Email almir@optimum.ba anytime to unsubscribe or have your address deleted.

- Replace `hello@supercoding.org` with `almir@optimum.ba` in Organization structured data so `almir@optimum.ba` is the sole receiving address.
- Update `spec/app.feature` and `spec/app.spec.test.mjs` for the waitlist notice, approved `/privacy/` copy without analytics, and `almir@optimum.ba`. Depend on no home-page section other than the waitlist form, footer, and `/privacy/`.
- Earlier Intent `supercoding-privacy-page-and-footer-polish` recorded the superseded `/privacy/` wording; update it if shaping requires, otherwise earlier Intents are history.
- Unchanged: waitlist API, home-page Plausible analytics, security headers, middle-dot footer separators, and footer links; named checks stay green.

### Acceptance

Runs from the repository root, fails on main (`84f64c3`), depends only on the waitlist form notice, footer Privacy link, `/privacy/`, and receiving email, and passes after:

```sh
npm run build && python3 -c '
import html, re
def text(p):
    s = re.sub(r"</?(?:p|div|li|h[1-6]|br|dt|dd|tr|td|th)\b[^>]*>", " ", open(p).read())
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", s))).strip()
home = open("dist/index.html").read()
assert re.search(r"We only use your email for Super Coding updates\.\s*<a\b[^>]*href=\"/privacy/?\"[^>]*>Privacy</a>", home)
assert "hello@supercoding.org" not in home and "almir@optimum.ba" in home
assert re.search(r"<footer\b[^>]*>.*?href=\"/privacy/?\".*?</footer>", home, re.S)
priv_raw = open("dist/privacy/index.html").read()
assert "plausible.io/js/" not in priv_raw and "plausible.init" not in priv_raw and "hello@supercoding.org" not in priv_raw
priv = text("dist/privacy/index.html")
for s in (
    "supercoding.org. The data controller is Optimum Tech, LLC. If you have questions about privacy, email almir@optimum.ba.",
    "Cloudflare Pages hosts this website.",
    "the Privacy page does not load analytics.",
    "stored in Resend solely to send Super Coding launch and editorial updates.",
    "Email almir@optimum.ba anytime to unsubscribe or have your address deleted.",
):
    assert s in priv, s
'
```

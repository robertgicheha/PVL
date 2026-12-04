# Speed, accessibility and device test report

Contract phase 1 asks for a speed and device-test report. This is the result of the checks that can be run on a developer machine against a **production build**. It is not a substitute for the same tests on the staging server over Safaricom and Airtel 4G, which the SLA names as the standard. Run both again on staging before launch.

## How it was measured
- Production build served by Node, then the same build behind a compressing proxy that stands in for Nginx or Cloudflare (brotli).
- Lighthouse 12+, mobile preset, simulated slow-4G throttling, Microsoft Edge in headless mode.
- axe-core with the WCAG 2.0 A/AA and 2.1 A/AA rule sets, run in Edge after scrolling each page so lazy content is loaded.
- Overflow check: horizontal scroll width compared with the screen width at nine sizes.

## Lighthouse (mobile, behind a compressing proxy)

| Page | Performance | Accessibility | Best practices | SEO | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|
| Home | 85 | 100 | 100 | 100 | 2.9 s | 330 ms | 0 |
| Service page (waterproofing) | 96 | 100 | 100 | 100 | 2.7 s | 10 ms | 0 |
| Blog list | 95 | 100 | 100 | 100 | 2.7 s | 130 ms | 0 |

**Reading the result honestly.** Accessibility, best practices and SEO meet the 90+ target everywhere tested. Performance meets 90+ on inner pages and is **85 on the home page**, below the SLA's 90. LCP is 2.7 to 2.9 s under Lighthouse's deliberately slow simulated network, against the SLA's "under 2.0 s on Safaricom and Airtel 4G". Real 4G is usually faster than the simulation, but that is not proven. Without compression (Node serving directly) the home page scores about 66 to 75, so **brotli or gzip at Nginx or Cloudflare is required** (see `deploy/nginx.conf`).

Likely next steps if staging confirms a shortfall on the home page: split the long home page so lower sections load later, reduce the JavaScript sent on first load, and use a smaller hero image variant on phones.

## Accessibility (axe-core, WCAG 2.1 A and AA)
Automated checks found **no violations** on 19 pages at 1366 px and 17 pages at 390 px: home, about, why choose us, industries, a service, a location, projects, testimonials, blog, FAQs, contact, get a quote, book a visit, cost estimator, privacy, terms and sitemap. Two real problems were found and fixed while testing (a contrast ratio on the call-to-action band, and invalid description-list markup in the figures strip).

Automated tools find roughly a third to half of accessibility problems. **Still to do:** a keyboard-only walk-through of the quote and booking forms, a screen-reader pass (NVDA or VoiceOver), and a check at 200% text zoom.

## Screen sizes (no horizontal scrolling, hamburger menu where expected)

| Width | Device class | Home, service, blog, projects, quote, contact | Hamburger menu |
|---|---|---|---|
| 360 px | Samsung A-series | no overflow | yes |
| 375 px | iPhone SE | no overflow | yes |
| 390 px | iPhone 14 | no overflow | yes |
| 412 px | Large Android | no overflow | yes |
| 768 px | iPad portrait | no overflow | yes |
| 820 px | iPad Air | no overflow | yes |
| 1024 px | iPad landscape | no overflow | yes |
| 1366 px | Laptop | no overflow | no (full menu) |
| 1920 px | Desktop | no overflow | no (full menu) |

These are **emulated** screen sizes in a desktop browser. They check layout, not the behaviour of real iOS Safari or Samsung Internet. Test on at least one real iPhone, one Samsung A-series phone and one iPad before sign-off.

## Functional tests
Run from the repository: 22 unit tests (business rules, blog schedule and link logic, county and town validation), 50 end-to-end checks of forms, security and the lead pipeline, 74 checks of the CRM and marketing module, 67 checks of the blog scheduler, home-page and menu CMS, banners, service-page length, review markup, monthly report and server panel, and a site-wide check of 77 pages, their links, images and redirects. All passed on the final build; a browser walk through all 35 dashboard screens showed no errors. See the README for the commands.

# Traceability: audit, Contract and SLA

Status key: **Built** = in the code and covered by a local test or check. **Needs setup** = the code is in place but needs an account, key or server, and has **not** been tested against the live provider. **Content** = the feature exists and Pawil must supply the information. **Open** = work still to do, with the reason.

Documents checked: *Website_Development_Contract* (1 December 2026), *Service Level Agreement* and the *Website Audit & Modernization Proposal* (13 November 2026).

## 1. Audit issue register (28)

| # | Sev. | Issue | Status | How it is closed |
|---|---|---|---|---|
| 1 | Critical | Newsletter shows raw shortcode | Built, needs SMTP | Own double opt-in form, subscriber list, campaigns (no Mailchimp or Brevo) |
| 2 | Critical | No WhatsApp button | Built | Floating button with per-page message. Confirm the number is on WhatsApp |
| 3 | Critical | No analytics or conversion tracking | Needs setup | Call, WhatsApp, email and form events go to the database and the GTM `dataLayer`. Needs a GTM ID with GA4 tags |
| 4 | Critical | No cookie consent | Built | Categories, equal accept and reject, consent log |
| 5 | Critical | No physical address | Built | Footer, contact page, map, LocalBusiness data |
| 6 | High | No H1 | Built | The site check finds one H1 on every page |
| 7 | High | Two H1s on posts | Built | Body H1s become H2s on migration and on every save |
| 8 | High | Long titles | Built | Every page is 60 characters or fewer |
| 9 | High | Meta descriptions | Built, review wording | 155 or fewer, rewritten per page |
| 10 | High | No structured data | **Built** | LocalBusiness/GeneralContractor, Service, Article, FAQPage, BreadcrumbList. **Review and AggregateRating are added automatically for any Google review that has a star rating recorded** (Testimonials > star rating). None is recorded yet, so none is published |
| 11 | High | Duplicate Yellow Pages site | Open (external) | Only Yellow Pages Kenya can change it. Ready-to-send request: `YELLOW-PAGES-REQUEST.md` |
| 12 | High | Thin service pages | **Built** | Each of the 7 pages is 830 to 1,060 words including FAQs: direct answer, scope, who it is for, process, options, cost factors, quality checks, mistakes, portfolio work, FAQs. **Pawil must review the wording** |
| 13 | High | Truncated copy | Built, proofread posts | Service and About copy rewritten. Proofread migrated posts |
| 14 | High | Posts do not link to services | Built | Related-service block on each post. The blog scheduler also adds at least four internal links to every new post |
| 15 | High | Heavy slider | Built | One static WebP hero |
| 16 | High | Version disclosure | Built | No WordPress. `x-powered-by` is off |
| 17 | High | No bot protection | Needs setup | Honeypot and rate limits work now. Turnstile needs keys and is mandatory in production |
| 18 | Medium | Empty alt text | Built | The CMS requires alt text for every image, including banners |
| 19 | Medium | Empty `#` links | Built | The site check finds none |
| 20 | Medium | Keyword-stuffed nav link | Built | "Contact" |
| 21 | Medium | No live chat | Needs setup | Built-in chat (Dashboard > Conversations), Tawk.to or Crisp, chosen in Settings > Live chat. Loads after consent. WhatsApp is the fallback |
| 22 | Medium | No scroll-top or mobile bar | Built | |
| 23 | Medium | Projects lack case-study detail | Built, **content** | The template has client type, value band, duration, scope, outcome and gallery. The editor lists what is missing on each project. **Pawil must supply the facts**; none were invented |
| 24 | Medium | Blog architecture | Built | Categories, tags, related posts, author profile (a "Pawil Ventures Team" author is assigned; replace with named engineers). No table of contents |
| 25 | Medium | Spelling | Built | "Waterproofing" normalised on migration, flagged in the editor checklist, and set out in `STYLE-GUIDE.md` |
| 26 | Medium | No after-hours path | Built | Callback request, WhatsApp, online booking, chat |
| 27 | Low | Tracking parameters | Built | Clean social links |
| 28 | Low | Favicon, two Facebook hosts | Built | |

**The Contract (section 3) requires all 28 to be closed.** In this build, 23 are built and closed in code. Issue 11 depends on a third party. Issues 3, 17 and 21 close once the accounts are set up. Issue 23 needs Pawil's project facts.

## 2. Contract section 3: scope of work

| Area | Status | Notes |
|---|---|---|
| Week-1 quick fixes on the current site | Open | Needs the WordPress login. The steps are in `WEEK-1-QUICK-FIXES.md`; none were applied |
| Design: responsive, WCAG 2.1 AA, brand colours and logo | Built, partly verified | Palette taken from the logo (sky blue and steel grey). Automated WCAG checks pass (`TEST-REPORT.md`). Real-device, keyboard and screen-reader checks remain |
| Design approval before build | **Open** | Present this build as the design proposal and record approval |
| Development: Vue and Tailwind, Node, MySQL; 7 service pages, 4 location pages, About, Projects, Blog, Contact, Get a Quote | Built | Locations chosen from portfolio evidence (Nairobi, Kitengela, Thika, Kitale): **client to confirm**. Location pages are short (about 130 to 160 words) |
| CMS: pages, scheduled posts, projects, media, FAQs, testimonials, SEO fields, no developer needed | Built | Also home-page sections, menus, footer, banners, industries, cards and blocks, and change history on every record |
| Admin dashboard: roles, 2FA, login history, access logs, security settings, blocked IPs, backups, leads, bookings | Built | Also a Server page and a monthly report |
| Google Analytics 4 and Search Console panels | Needs setup | Needs a Google service account |
| AI-search (GEO) panel | Built, partly manual | Crawler visits and AI referrals are automatic. AI-engine mention checks are entered by hand |
| Blog: migration, categories, tags, authors, related posts, scheduled publishing, SEO checklist | Built | 27 posts migrated. A 12-month automated blog plan (48 posts) is also included: `BLOG-SCHEDULER.md` |
| Automation: instant alerts, lead pipeline, newsletter double opt-in, review requests, scheduled publishing, backups | Built; alerts need setup | Alerts and review requests need SMTP and WhatsApp Business Cloud API details and approved templates |
| Integrations: WhatsApp Business, live chat, GA4, GTM, Search Console, Google Business Profile, reviews, Maps, Mailchimp or Brevo | Needs setup | **Mailchimp or Brevo are replaced by the built-in newsletter and marketing module, at the client's request.** None of the integrations has been tested against a live account |
| Security: Cloudflare, Turnstile, rate limiting, HTTPS, headers, encrypted backups | Built / needs server | App-level controls built and tested. Cloudflare, HTTPS and the server itself are deployment tasks (`DEPLOYMENT.md`) |
| SEO and GEO: H1, titles, structured data, XML sitemap, 301s, llms.txt, AI-crawler access | Built | 54 redirects cover the URLs in the WordPress sitemaps. Check Search Console for any others |
| Compliance: cookie consent log, privacy policy for the Kenya Data Protection Act 2019 | Built, **legal review** | Privacy policy and terms are drafts for a lawyer. Check ODPC registration |
| Email: up to 3 branded mailboxes with SPF, DKIM, DMARC | Open | Server and DNS task. **The SLA and audit say up to 10, the Contract says 3** |
| Advanced package: booking, reminders, CRM with notes, follow-ups, Excel export, review requests, estimator, company profile | Built | **SMS reminders were removed at the client's request**; reminders go by WhatsApp and email. The estimator uses **sample rates**, and is hidden in production until Pawil enters approved figures. The company profile page stays hidden until a PDF is uploaded |
| Handover: training (up to 2 hours), user guide, full access to source code and accounts | Partly | `USER-GUIDE.md`, `MARKETING.md`, `BLOG-SCHEDULER.md` and `CREDENTIALS-REGISTER.md` (template) are written. Training and the Git repository shared with the client are still to do |

## 3. Contract section 5: deliverables by phase

| Phase | Deliverable | Status |
|---|---|---|
| 1. Discovery | Speed and device-test report | Built: `TEST-REPORT.md`. Repeat on staging over 4G |
| 1. Discovery | 30-keyword map | Built: `KEYWORD-MAP.md` (search volumes need Search Console) |
| 1. Discovery | Sitemap, redirect plan, copy briefs, design direction | Built: `/sitemap`, 54 redirects, `DESIGN.md` |
| 2. Build | Full site, dashboard, forms, chat, automations, blog migration on a private staging link | Built locally. Staging server: open |
| 3. Launch | Go-live, redirects, sitemap submitted, mailboxes, Google Business Profile update, Yellow Pages request | Open: launch checklist in `DEPLOYMENT.md` |
| 4. Handover | Training, user guide, credentials, source code | Partly, see above |

## 4. SLA section 3 and 5: standards and monthly service

| Standard | Status | Notes |
|---|---|---|
| Tested on iPhone, Samsung A-series, iPad, 1366 and 1920 px; WCAG 2.1 AA | Partly | Emulated sizes pass with no overflow. axe finds no violations. **Real-device and screen-reader tests remain** |
| Lighthouse mobile 90+; LCP under 2.0 s on Safaricom and Airtel 4G | **Not yet met everywhere** | Behind compression: 85 on the home page, 95 to 96 on inner pages, LCP 2.7 to 2.9 s on simulated slow 4G. Re-measure on staging |
| Staff update content without a developer; change history on every record | Built | |
| 2FA on every admin account; access removed within 1 hour of an exit request | Built | Mandatory authenticator app. Disabling a user ends access on their next request |
| Analytics refreshed daily | Needs setup | Runs daily once Google access is connected |
| One H1 per post; every post links to a service page | Built | |
| No enquiry lost: every submission stored with source, page and time | Built | Saved before any alert is attempted, and alerts are retried |
| Monthly security patches; critical in 48 hours | Process | `npm audit` shows moderate advisories to review. See `DEPLOYMENT.md` |
| All integrations tested at launch and checked monthly | Process | |
| Zero broken links from old URLs at launch | Built | Redirect map plus site check. Recheck against Search Console |
| Encrypted backups, 30-day retention, quarterly test restore | Built | Restore was tested locally. Copy backups off the server |
| Uptime 99.9% and instant alerts | Partly | The API records a heartbeat every 5 minutes and reports uptime in the monthly report. **Also set up an external monitor** (UptimeRobot or Better Stack) |
| Short monthly report: uptime, visitors, enquiries, issues fixed, recommendations | **Built** | Dashboard > Monthly report. It is emailed to the team on the first days of each month and can be printed as a PDF |
| Up to 2 blog posts a month supplied by the client | Built, exceeded | Plus the automated plan of 4 posts a month (first and third week) |
| Credentials custody and sealed register | Template | `CREDENTIALS-REGISTER.md` |

## 5. Document conflicts to settle before signing

1. **Mailboxes:** Contract says **up to 3**; SLA and audit say **up to 10**.
2. **Database:** the audit says PostgreSQL; the Contract says MySQL (followed here, and the Contract prevails).
3. **SMS:** the Contract and SLA list WhatsApp, SMS and email reminders. SMS was removed at the client's request, so the documents should be amended.
4. **Mailchimp or Brevo:** the documents name them. The built-in newsletter replaces them at the client's request.
5. **SLA section 3 table:** the rows for Integrations, Data protection, Email and Advanced extras have their "standard committed to" text in the wrong rows.
6. **SLA section 1:** the Contract date is blank.
7. **Contract section numbering:** it jumps from section 10 to section 12.

## 6. Facts to confirm with Pawil

- All new service, location, About, FAQ, industry and home-page wording, including "Written scope", the process steps, and the vision, mission and values.
- Privacy policy and terms: drafts for legal review. They are labelled as drafts on the site; remove the label after approval.
- Project stages (only stages stated on the old pages were set), counties (read from titles), and which project images are design visuals.
- Case-study facts for each project, and the star rating each Google review gave.
- The WhatsApp number, visiting hours, the four locations, and approved cost-estimator rates.
- Named engineers or staff for author profiles and the team page.

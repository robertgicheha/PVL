# Pawil Ventures website

The new pawilventures.com: public website, content management system, admin dashboard and lead automation.
Built for the Website Development Contract, the SLA and the 13 November 2026 Website Audit.

**Stack (Contract, section 3):** Vue 3 + Vite (single-page app; a small Node server adds page titles and text for search engines) · Tailwind CSS · Node.js (Express) · MySQL 8.
The audit suggests PostgreSQL; the Contract says MySQL and states that it takes precedence.

## Folder structure

```
./                           project root
├── documents/               Contract, SLA and website audit (reference only)
├── api/                     Node.js back end
│   ├── src/
│   │   ├── routes/          public.js, forms.js, auth.js, admin.js
│   │   ├── services/        notify, integrations, scheduler, backup
│   │   ├── lib/             business rules and helpers
│   │   ├── resources.js     CMS content types (drives the dashboard forms)
│   │   ├── schema.sql       MySQL schema
│   │   ├── migrate.js / seed.js
│   ├── seed/                service, location and legal copy; migrated WordPress content
│   ├── uploads/             optimised images (wp/ = migrated, media/ = dashboard uploads)
│   └── test/                unit tests
├── web/                     Vue 3 + Vite front end (src/views/Home.vue is the home page; src/pages are the other pages; serve/ is the production server)
│   ├── app/                 pages, components, composables, layouts
│   │   └── pages/admin/     dashboard
│   ├── server/              301s, sitemap.xml, robots.txt, llms.txt, security headers
│   └── public/brand/        logo, favicon, hero, social image
├── scripts/                 WordPress migration, site check, end-to-end test
├── deploy/                  Nginx and systemd examples
└── docs/                    traceability, design, deployment, user guide, week-1 fixes
```

## Run it locally

You need Node.js 20 or later and MySQL 8 (or `docker compose up -d`).

```bash
# 1. API
cd api
cp .env.example .env         # set DB_*, ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters)
npm install
npm run migrate
npm run seed
npm run dev                  # http://localhost:4000

# 2. Website (second terminal)
cd web
npm install
npm run dev                  # http://localhost:3000
```

The dashboard is at `/admin`. The first sign-in asks you to set up two-factor authentication.
Docker Compose publishes MySQL on port **3307**, so set `DB_PORT=3307` if you use it.

For a production build run `npm run build` in `web/`. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Tests

```bash
cd api && npm test                                          # business rules
node scripts/smoke-test.mjs http://localhost:3000           # production build: pages, links, SEO basics, 301s
# CRM and marketing checks (throwaway database; see the header of the file for the API start command)
E2E_EMAIL=.. E2E_PASSWORD=.. node scripts/marketing-test.mjs http://127.0.0.1:4000
E2E_EMAIL=.. E2E_PASSWORD=.. node scripts/e2e-test.mjs http://localhost:3000
# Blog scheduler, home page/menu CMS and server panel (throwaway database; see the header of the file)
E2E_EMAIL=.. E2E_PASSWORD=.. node scripts/blog-cms-test.mjs http://127.0.0.1:4000
```

The smoke test expects a production build (it checks the CSP header).
**The end-to-end test writes data.** Use it only on a throwaway database that has just been seeded, and restart the API first because the rate limits are held in memory.

## Documents

- [What is built against the Contract, SLA and audit, and what is still open](docs/TRACEABILITY.md)
- [Design direction](docs/DESIGN.md)
- [Deployment and integrations](docs/DEPLOYMENT.md)
- [Deployment on Render (Docker)](docs/RENDER.md)
- [Dashboard user guide](docs/USER-GUIDE.md)
- [CRM and marketing module: campaigns, automations, conversations, AI, chat](docs/MARKETING.md)
- [Automated blog scheduler and poster](docs/BLOG-SCHEDULER.md)
- [Speed, accessibility and device test report](docs/TEST-REPORT.md)
- [30-keyword map](docs/KEYWORD-MAP.md)
- [Editorial style guide](docs/STYLE-GUIDE.md)
- [Credentials register template](docs/CREDENTIALS-REGISTER.md)
- [Yellow Pages duplicate-site request](docs/YELLOW-PAGES-REQUEST.md)
- [Week-1 quick fixes on the current WordPress site](docs/WEEK-1-QUICK-FIXES.md)

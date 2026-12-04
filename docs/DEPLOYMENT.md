# Deployment

Target: Ubuntu server, Node.js LTS, MySQL 8, Nginx, behind Cloudflare. All accounts stay in Pawil's name (SLA section 6).

## 1. Staging first
Use a private subdomain protected by a password or Cloudflare Access, with its own database. While on staging add `X-Robots-Tag: noindex` in Nginx. Remove it at launch.

## 2. Server
```bash
sudo mysql -e "CREATE DATABASE pawil CHARACTER SET utf8mb4; CREATE USER 'pawil'@'localhost' IDENTIFIED BY '<strong password>'; GRANT ALL ON pawil.* TO 'pawil'@'localhost';"
cd /srv/pawil/api && npm ci --omit=dev && npm run migrate && npm run seed
cd /srv/pawil/web && npm ci && npm run build
```
`api/.env`: `NODE_ENV=production`, `SITE_URL=https://pawilventures.com`, and new random values for `JWT_SECRET`, `DATA_KEY` and `INTERNAL_SECRET`. The API will not start in production without them.
**Store `DATA_KEY` in the password manager.** Without it, backups and 2FA secrets cannot be read.

Web service environment: `NUXT_PUBLIC_SITE_URL`, `NUXT_API_BASE=http://127.0.0.1:4000`, `NUXT_INTERNAL_SECRET` (same value as the API).

Use `deploy/pawil-api.service`, `deploy/pawil-web.service` and `deploy/nginx.conf`. Remove `ADMIN_PASSWORD` from `.env` after the first seed.
Run a single API process: the scheduler and rate limits live in that process.
The web server (web/serve/server.js) does not need to be, and should not be, reachable from the internet except through Nginx.

`TRUST_PROXY`: 1 when Nginx restores the real visitor IP from Cloudflare, as in the example config. Check that **Security > Your address** shows your own IP before using blocked IPs.

## 3. Integrations
Production forms return an error until `TURNSTILE_SECRET` is set. Do this before testing forms.

| Service | Where | Notes |
|---|---|---|
| Turnstile | secret in `api/.env`; site key in Dashboard > Settings | |
| Email alerts | `SMTP_*`, `ALERT_EMAILS` | |
| WhatsApp Cloud API | `WHATSAPP_*` | Create and get approval for three templates (alert, reminder, review), each with one body variable. Without templates, WhatsApp only delivers inside a 24-hour customer window |
| Newsletter and campaigns | Built in | Uses the SMTP details in Dashboard > Settings > Email. See MARKETING.md |
| AI writing assistant | Dashboard > Settings > AI | Your own Anthropic or OpenAI key |
| WhatsApp webhook | Dashboard > Settings > WhatsApp | Meta must reach `https://your-site/api/webhooks/whatsapp` |
| GTM and GA4 | GTM ID in Settings | In GTM add the GA4 tag, enable consent checks, add history-change page views, and mark `generate_lead`, `call_click`, `whatsapp_click` as key events |
| Live chat | Dashboard > Settings > Live chat | Built-in chat, Tawk.to or Crisp. Set the offline message to point to WhatsApp |
| GA4 and Search Console panels | `GOOGLE_SERVICE_ACCOUNT_FILE`, `GA4_PROPERTY_ID`, `GSC_SITE_URL` | Enable the Analytics Data and Search Console APIs; add the service account email to both properties |
| Google reviews and profile | links in Settings | |

Email, WhatsApp, AI and chat details can be saved in the dashboard without a restart. Server settings in `.env` can be edited in Dashboard > Settings > Environment (they need a restart). Send a test through every integration at launch, then check monthly (SLA).

### Server panel (Dashboard > Server)
Shows memory, disk, database, background jobs and recent errors. To restart services from the dashboard, list them in `api/.env`:
`MANAGED_SERVICES=pawil-api,pawil-web,nginx` and give the API's user a narrow sudo rule, for example in `/etc/sudoers.d/pawil`:
`pawil ALL=(root) NOPASSWD: /usr/bin/systemctl restart pawil-api, /usr/bin/systemctl restart pawil-web, /usr/bin/systemctl restart nginx`
(`pawil-api.service` uses `NoNewPrivileges=true`, which blocks sudo: for this feature remove that line from the API unit.) Without these, the panel still shows health and "Restart the API" works because systemd restarts the process (`Restart=always`). No command line is exposed, and each restart asks for the administrator's password.

## 4. Email
Create the mailboxes (settle 3 or 10 first, see TRACEABILITY.md). Publish SPF, DKIM and DMARC (start at `p=none` with reporting, then tighten). **Do not change MX records without migrating existing mail.**

## 5. Cloudflare
SSL mode Full (strict), firewall managed rules, a rate rule on `/api/auth/*`. Do not cache `/api/*` or `/admin*`. Check that bot settings do not block the AI crawlers allowed in robots.txt. Disable Rocket Loader and other script rewriting, which breaks the Content Security Policy.

## 6. Backups and monitoring
- The API writes an encrypted database and private-file backup nightly to `BACKUP_DIR` and prunes after 30 days.
- Copy `BACKUP_DIR` **and** `api/uploads/` off the server daily (for example `rclone` to object storage).
- Quarterly test restore into a scratch database:
  `DB_NAME=pawil_restore npm run migrate && DB_NAME=pawil_restore npm run restore -- backups/<file> --yes`
  Restoring also writes the backed-up private files into `api/private/`.
- Uptime: monitor `/` and `/api/health` with UptimeRobot or Better Stack, alerting by email (SLA target 99.9%).
- Patching: `npm audit` monthly; critical fixes within 48 hours.

Known audit notes on 1 December 2026: `npm audit` reports moderate advisories in both projects. In the API they come from `uuid` inside `exceljs`; the advisory applies when a caller passes its own buffer to certain uuid functions. In `web/` the audit reports 9 moderate findings, including one in `minimatch`. They have not been analysed individually: review them before launch. Do not use `npm audit fix --force` without retesting.

## 7. Launch checklist (week 7)
- [ ] Export and keep a full backup of the WordPress site and database
- [ ] Re-run `python scripts/migrate_wordpress.py` for new posts. The seed adds only new slugs and keeps dashboard edits, so do this before WordPress is switched off
- [ ] Estimator rates approved, or estimator disabled
- [ ] Legal pages approved and "Draft" labels removed
- [ ] `node scripts/smoke-test.mjs https://staging-address` passes (disable staging password for the run or run on the server)
- [ ] Lighthouse mobile 90+ and LCP under 2.0 s; accessibility audit; device tests
- [ ] DNS cut-over, then spot-check old URLs for 301s
- [ ] Submit `/sitemap.xml` in Search Console; check coverage daily for two weeks
- [ ] Update Google Business Profile; send the Yellow Pages canonical/noindex request
- [ ] Change passwords and prepare the sealed credentials register


## Building and running the web app

`cd web && npm install && npm run build` creates web/dist. `npm start` (node serve/server.js) serves it on PORT (default 3000) and reads SITE_URL, API_BASE and INTERNAL_SECRET from the environment or web/.env (the old NUXT_ names still work). For development, `npm run dev` starts Vite on port 3000 and forwards /api and /uploads to API_BASE (default http://127.0.0.1:4000).

# Deploying on Render

| Where | Database |
|---|---|
| Your computer (localhost) | MySQL, as before (`DB_CLIENT=mysql`, the default) |
| Render | SQLite: one file, `/data/pawil.sqlite`, on the web service's disk |

There is one Render service, `pawil-web`: the website and API in one container, built from [Dockerfile](../Dockerfile). [src/sqlite.js](../api/src/sqlite.js) translates the API's MySQL queries and [schema.sql](../api/src/schema.sql) for SQLite, so there is one copy of each.

**The service needs a disk at `/data`, and Render only attaches disks to paid services.** Without it the site starts, but the database and uploads are erased at every deploy or restart (the log shows a warning).

On every start, [start.mjs](../deploy/render/start.mjs) updates the tables, fills the database **only if it is empty**, then runs the API and the web server.

## 1. Put the code on GitHub
```bash
git add -A
git commit -m "Use SQLite on Render"
git push origin main
```
`.env` files, databases, backups, private files and `documents/` are excluded by `.gitignore`.

## 2. Create the service
**New service:** in Render choose **New > Blueprint**, connect the repository and accept [render.yaml](../render.yaml). It creates the disk and the secrets. Enter `ADMIN_EMAIL`, `ADMIN_PASSWORD` (at least 12 characters) and `TURNSTILE_SECRET` when asked.

**A web service you already created by hand** does not read `render.yaml`. Set these in its dashboard:

| Where | Setting |
|---|---|
| Settings | Runtime Docker, health check path `/api/health` |
| Disks | Mount path `/data`, 5 GB (needs a paid plan) |
| Environment | `DB_CLIENT` = `sqlite`, `SQLITE_PATH` = `/data/pawil.sqlite` |
| Environment | `JWT_SECRET`, `DATA_KEY`, `INTERNAL_SECRET`: three different random strings of 32 characters or more |
| Environment | `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `TURNSTILE_SECRET` |
| Environment | Remove any `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` |

Without `TURNSTILE_SECRET` the website's forms return an error. Enter the matching site key in Dashboard > Settings.

## 3. Straight after the first deploy
- Sign in at `https://<your-service>.onrender.com/pvl` and scan the QR code with an authenticator app.
- Keep a copy of `DATA_KEY` in your password manager. Without it, backups and two-factor secrets cannot be read.
- Delete `ADMIN_PASSWORD` from the environment.

### Check visitor addresses
Open **Dashboard > Security** and compare "Your address" with what a site such as whatismyipaddress.com shows. The sign-in limits and blocked addresses depend on it. If they differ, set `WEB_TRUST_PROXY` to `2` (then `3`) until they match. Go no higher than needed: too high a number lets visitors fake their address. Leave `TRUST_PROXY` at `1`.

## 4. Your own domain
1. **Settings > Custom Domains**: add the domain and create the DNS records Render shows. Do not change the MX (email) records.
2. Add the environment variable `SITE_URL` = `https://pawilventures.com` (the exact address visitors use) and redeploy.

If `SITE_URL` does not match the address in the browser, sign-in and forms answer "Request rejected".

## 5. Copy the data on your computer to Render
The two databases are **not synchronised automatically**. This command copies your computer's data to the live site, one way, whenever you run it:

```bash
node scripts/push-to-render.mjs <ssh-address> --yes
```

> **It replaces everything in the live database**, including enquiries, bookings, subscribers, users and dashboard edits made on the live site since the last copy. It takes a backup of the live database first, but does not merge. Once real visitors use the site, check the live dashboard before copying.

Before the first run:
1. Set `DATA_KEY` on Render to the value in your local `api/.env`, and redeploy.
2. Add your SSH public key in Render (Account Settings > SSH Public Keys). The `<ssh-address>` is under the service's **Connect > SSH**, such as `srv-xxxx@ssh.frankfurt.render.com`.
3. Have your local MySQL running. Remove test users and test enquiries from it.

Afterwards restart the service in Render and sign in again. The command copies the database, private files, and pictures uploaded in your local dashboard.

## Day to day
- **Deploys:** every push to the connected branch deploys. Because of the disk, the site is offline for a short moment during each deploy, and it runs as a single instance.
- **Settings:** change environment variables in Render. Anything saved in Dashboard > Settings > Environment is lost at the next deploy. Email, WhatsApp, AI and chat settings saved in the dashboard are kept in the database.
- **Backups:** the nightly backup stays on the same disk as the database. Download copies regularly from Dashboard > Security, and keep a copy of the uploaded pictures elsewhere. It does not include uploaded pictures.
- **Forgotten password:** in the Render shell, `cd /app && node deploy/render/with-env.mjs src/cli/reset-admin.js you@example.com "A-long-new-password"`.
- **Changing the database code:** write queries for MySQL as usual. If you use a MySQL feature SQLite lacks, add it to [src/sqlite.js](../api/src/sqlite.js), and test both.

## Going back to MySQL on a server
Set `DB_CLIENT=mysql` and the `DB_*` variables. For a MySQL private service on Render, restore the commented-out lines in [render.yaml](../render.yaml) (it uses [mysql.Dockerfile](../deploy/render/mysql.Dockerfile)).

## Try the image on your computer
```bash
docker build -t pawil-web .
```

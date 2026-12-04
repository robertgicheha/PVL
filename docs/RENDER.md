# Deploying on Render

[render.yaml](../render.yaml) describes the whole setup, so Render creates it in one go.

| Service | What it is | Disk |
|---|---|---|
| `pawil-web` (web service) | Website and API in one container, built from [Dockerfile](../Dockerfile) | `/data`: uploaded pictures, private files, backups |
| `pawil-db` (private service) | MySQL 8, from [mysql.Dockerfile](../deploy/render/mysql.Dockerfile). Not reachable from the internet | `/var/lib/mysql` |

Render has no managed MySQL and only attaches disks to paid services, so **both services need a paid plan**. Check current prices at render.com/pricing.

On every start, [start.mjs](../deploy/render/start.mjs) waits for the database, updates the tables, fills the database **only if it is empty**, then runs the API and the web server.

## 1. Put the code on GitHub
```bash
git add -A
git commit -m "Add Render deployment"
git push origin main        # use your branch name if it is not main
```
`.env` files, backups, private files and `documents/` are excluded by `.gitignore`.

## 2. Create the services
1. In Render: **New > Blueprint**, connect the repository, and accept `render.yaml`.
2. Fill in the values Render asks for:

| Value | Notes |
|---|---|
| `ADMIN_EMAIL` | The first administrator |
| `ADMIN_PASSWORD` | At least 12 characters. A weak one stops the first start (see the logs) |
| `TURNSTILE_SECRET` | From Cloudflare Turnstile. Without it the website's forms return an error. Enter the matching site key in Dashboard > Settings |

3. Apply. The first deploy takes several minutes. "Waiting for MySQL" in the log is normal while the database starts.

## 3. Straight after the first deploy
- Sign in at `https://<your-service>.onrender.com/pvl` and scan the QR code with an authenticator app.
- Copy `DATA_KEY` from `pawil-web` > **Environment** into your password manager. Without it, backups and two-factor secrets cannot be read.
- Delete `ADMIN_PASSWORD` from the environment.

### Check visitor addresses
Open **Dashboard > Security** and compare "Your address" with what a site such as whatismyipaddress.com shows. The sign-in limits and blocked addresses depend on it. If they differ, set `WEB_TRUST_PROXY` to `2` (then `3`) on `pawil-web` until they match. Go no higher than needed: too high a number lets visitors fake their address. Leave `TRUST_PROXY` at `1`.

## 4. Your own domain
1. `pawil-web` > **Settings > Custom Domains**: add the domain and create the DNS records Render shows. Do not change the MX (email) records.
2. Add the environment variable `SITE_URL` = `https://pawilventures.com` (the exact address visitors use) and redeploy.

Until `SITE_URL` is set, the `onrender.com` address is used. If it does not match the address in the browser, sign-in and forms answer "Request rejected".

## 5. Bring over content from your computer (optional)
The new site starts with the content that comes with the code. Edits made in your local dashboard, and pictures you uploaded there, are not in Git. To move them:
1. Set `DATA_KEY` on `pawil-web` to the value in your local `api/.env`, and redeploy. Do this before signing in for the first time.
2. Locally: `cd api && npm run backup`. This writes a file in `api/backups/`.
3. Copy that file to `/data/backups/`, and the contents of `api/uploads/media/` and `api/uploads/avatars/` to the same folders under `/data/uploads/`. See Render's documentation on transferring files to a disk.
4. In `pawil-web` > **Shell**: `cd /app/api && node src/cli/restore.js /data/backups/<file> --yes`, then restart the service.

Restoring **replaces** the database, including users, with your local one. Remove any test users and test enquiries locally first.

## Day to day
- **Deploys:** every push to the connected branch deploys. Because of the disk, the site is offline for a short moment during each deploy, and it runs as a single instance.
- **Settings:** change environment variables in Render. Anything saved in Dashboard > Settings > Environment is lost at the next deploy. Email, WhatsApp, AI and chat settings saved in the dashboard are kept in the database.
- **Server panel:** "Restart the API" works. Restarting other services is done in Render.
- **Backups:** the nightly backup stays on the same disk as the files. Download copies regularly from Dashboard > Security, and keep a copy of the uploaded pictures elsewhere. It does not include uploaded pictures.
- **Forgotten password:** in the shell, `cd /app/api && node src/cli/reset-admin.js you@example.com "A-long-new-password"`.
- **Memory:** both services start on the smallest paid size. If the log shows "out of memory", choose a larger plan and update `plan:` in `render.yaml`.

## Try the image on your computer
```bash
docker build -t pawil-web .
docker build -t pawil-db -f deploy/render/mysql.Dockerfile deploy/render
```

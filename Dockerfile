# The whole website in one image: the Vue front end (served by web/serve/server.js) and the API.
# Used by render.yaml. The database is a SQLite file on the persistent disk.

# ── 1. Build the front end ──
FROM node:24-bookworm-slim AS web
WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY web/ ./
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

# ── 2. Install what the API needs to run ──
FROM node:24-bookworm-slim AS api
WORKDIR /app/api
COPY api/package.json api/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

# ── 3. The image that runs ──
FROM node:24-bookworm-slim
# SQLite, because Render has no managed MySQL. For a MySQL host, set DB_CLIENT=mysql and the DB_* variables.
ENV NODE_ENV=production DATA_DIR=/data PORT=10000 DB_CLIENT=sqlite
WORKDIR /app
COPY api/ api/
COPY --from=api /app/api/node_modules api/node_modules
COPY web/package.json web/package.json
COPY web/serve/ web/serve/
COPY --from=web /app/web/node_modules web/node_modules
COPY --from=web /app/web/dist web/dist
COPY deploy/render/start.mjs deploy/render/with-env.mjs deploy/render/

# Everything the website writes lives on the persistent disk (/data), so that a new deploy does not erase it.
# The pictures that come with the code are kept aside and copied to the disk when the container starts.
RUN mkdir -p api/uploads \
  && mv api/uploads api/uploads-seed \
  && ln -s /data/uploads api/uploads \
  && ln -s /data/private api/private \
  && ln -s /data/backups api/backups \
  && mkdir -p /data \
  && chown node:node /data api web

# Lets Render's SSH reach the container, which scripts/push-to-render.mjs uses to copy data to the live site.
RUN mkdir -p /root/.ssh && chmod 0700 /root/.ssh && usermod -p '*' root

EXPOSE 10000
CMD ["node", "deploy/render/start.mjs"]

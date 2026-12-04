# The whole website in one image: the Vue front end (served by web/serve/server.js) and the API.
# Used by render.yaml. The database is a separate service: see deploy/render/mysql.Dockerfile.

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
ENV NODE_ENV=production DATA_DIR=/data PORT=10000
WORKDIR /app
COPY api/ api/
COPY --from=api /app/api/node_modules api/node_modules
COPY web/package.json web/package.json
COPY web/serve/ web/serve/
COPY --from=web /app/web/node_modules web/node_modules
COPY --from=web /app/web/dist web/dist
COPY deploy/render/start.mjs deploy/render/start.mjs

# Everything the website writes lives on the persistent disk (/data), so that a new deploy does not erase it.
# The pictures that come with the code are kept aside and copied to the disk when the container starts.
RUN mkdir -p api/uploads \
  && mv api/uploads api/uploads-seed \
  && ln -s /data/uploads api/uploads \
  && ln -s /data/private api/private \
  && ln -s /data/backups api/backups \
  && mkdir -p /data \
  && chown node:node /data api web

EXPOSE 10000
CMD ["node", "deploy/render/start.mjs"]

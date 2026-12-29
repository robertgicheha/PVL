// Production web server: serves the built app (dist), keeps the redirects, maintenance page, security
// headers, robots.txt, sitemap.xml and llms.txt the old server provided, and forwards /api and /uploads
// to the Node API when Nginx is not doing that.
// Environment: SITE_URL, API_BASE, INTERNAL_SECRET, HOST, PORT.
import express from 'express';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import zlib from 'node:zlib';
import { randomBytes } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describePage, injectHead, pageDataUrls } from './seo.js';

// Settings come from the environment or web/.env. The older NUXT_ names still work.
if (existsSync(new URL('../.env', import.meta.url))) process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url)));
const env = (name, old) => process.env[name] || process.env[old];
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const API = (env('API_BASE', 'NUXT_API_BASE') || 'http://127.0.0.1:4000').replace(/\/$/, '');
const BASE = (env('SITE_URL', 'NUXT_PUBLIC_SITE_URL') || 'http://localhost:3000').replace(/\/$/, '');
const SECRET = env('INTERNAL_SECRET', 'NUXT_INTERNAL_SECRET') || 'dev-only-insecure-INTERNAL_SECRET-000000000000000000';
const PROD = process.env.NODE_ENV === 'production';
const AI_BOTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'CCBot'];

const api = async (path, options = {}) => {
  const res = await fetch(API + path, { ...options, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw Object.assign(new Error(`API ${res.status}`), { status: res.status });
  return res.json();
};
const escapeHtml = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const xml = (v) => String(v).replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);
const readTemplate = () => readFileSync(`${dist}index.html`, 'utf8');
const cached = readTemplate();
// In production the page is read once. Elsewhere it is read each time, so a fresh build shows at once.
const template = () => (PROD ? cached : readTemplate());

const app = express();
app.disable('x-powered-by');
// Proxies in front of this server that add the visitor's address (1 = Nginx).
app.set('trust proxy', Number(process.env.WEB_TRUST_PROXY ?? 1));

app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    ...(PROD ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } : {}),
  });
  next();
});

// ── Compression. Text is sent compressed (Brotli, or gzip for older browsers). Nginx, where it is used, leaves
//    responses that are already compressed alone. ──
const COMPRESSIBLE = /^(text\/|application\/(json|javascript|xml|manifest\+json)|image\/svg\+xml)/;
const encodingFor = (req) => {
  const choice = req.acceptsEncodings('br', 'gzip');
  return choice === 'br' || choice === 'gzip' ? choice : null;
};
const pack = (buffer, encoding, quality) => (encoding === 'br'
  ? zlib.brotliCompressSync(buffer, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: quality, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: buffer.length } })
  : zlib.gzipSync(buffer, { level: quality > 9 ? 9 : 6 }));

// API and uploads (single-server and test setups). Nginx does this in production.
const forward = (req, res) => {
  if (req.originalUrl.startsWith('/api/internal')) return res.status(404).end();
  const target = new URL(API + req.originalUrl);
  const encoding = encodingFor(req);
  const proxied = (target.protocol === 'https:' ? https : http).request(target, {
    method: req.method,
    headers: { ...req.headers, host: target.host, 'x-forwarded-for': req.ip || '' },
  }, (upstream) => {
    const headers = { ...upstream.headers };
    const squeeze = encoding && !headers['content-encoding'] && COMPRESSIBLE.test(headers['content-type'] || '') && Number(headers['content-length'] || 2000) > 1024;
    if (!squeeze) { res.writeHead(upstream.statusCode, headers); upstream.pipe(res); return; }
    delete headers['content-length'];
    headers['content-encoding'] = encoding;
    headers.vary = headers.vary ? `${headers.vary}, Accept-Encoding` : 'Accept-Encoding';
    res.writeHead(upstream.statusCode, headers);
    const stream = encoding === 'br' ? zlib.createBrotliCompress({ params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } }) : zlib.createGzip({ level: 6 });
    upstream.pipe(stream).pipe(res);
  });
  proxied.on('error', () => res.status(502).end());
  req.pipe(proxied);
};
app.use('/api', forward);
app.use('/uploads', forward);

// Lists that change rarely are kept for a short time.
const cache = { redirects: { until: 0, map: new Map() }, maintenance: { until: 0, enabled: false, message: '' } };
async function redirects() {
  if (Date.now() >= cache.redirects.until) {
    cache.redirects.until = Date.now() + 2000;
    try {
      const rows = await api('/api/public/redirects');
      cache.redirects.map = new Map(rows.map((r) => [r.from_path.replace(/\/$/, '') || '/', r.to_path]));
      cache.redirects.until = Date.now() + 60000;
    } catch (e) { console.error('redirects unavailable', e.message); }
  }
  return cache.redirects.map;
}
async function maintenance() {
  if (Date.now() >= cache.maintenance.until) {
    cache.maintenance.until = Date.now() + 15000;
    try { Object.assign(cache.maintenance, await api('/api/public/maintenance')); } catch { /* keep the last state */ }
  }
  return cache.maintenance;
}

app.get('/robots.txt', (req, res) => {
  res.set('Cache-Control', 'public, max-age=3600');
  res.type('text/plain').send(`User-agent: *\nAllow: /\n\nAgentmap: ${BASE}/.well-known/ard.json\nSitemap: ${BASE}/sitemap.xml\n`);
});

const STATIC_PAGES = ['/', '/about', '/why-choose-us', '/industries', '/testimonials', '/services', '/locations', '/projects', '/blog', '/contact', '/get-a-quote',
  '/book-a-visit', '/cost-estimator', '/company-profile', '/faq', '/privacy', '/terms', '/sitemap'];
app.get('/sitemap.xml', async (req, res, next) => {
  try {
    const [items, site] = await Promise.all([api('/api/public/sitemap'), api('/api/public/site')]);
    const pages = STATIC_PAGES.filter((p) => p !== '/company-profile' || site.hasProfile);
    if (site.counts.team) pages.push('/team');
    if (site.counts.downloads) pages.push('/downloads');
    const entry = (path, updated, image) => ['<url>', `<loc>${xml(BASE + path)}</loc>`,
      updated ? `<lastmod>${new Date(updated).toISOString()}</lastmod>` : '',
      image ? `<image:image><image:loc>${xml(BASE + image)}</image:loc></image:image>` : '', '</url>'].join('');
    res.set('Cache-Control', 'public, max-age=3600');
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${pages.map((p) => entry(p)).join('\n')}
${items.map((i) => entry(i.path, i.updated_at, i.image)).join('\n')}
</urlset>`);
  } catch (e) { next(e); }
});

app.get('/llms.txt', async (req, res, next) => {
  try {
    const [site, projects, downloads] = await Promise.all([
      api('/api/public/site'), api('/api/public/projects').catch(() => ({ items: [] })), api('/api/public/downloads').catch(() => []),
    ]);
    const link = (title, path, note = '') => `- [${title}](${BASE}${path})${note ? `: ${note}` : ''}`;
    const where = (p) => [p.category, p.location || p.county, p.client_public && `client: ${p.client_public}`].filter(Boolean).join(', ');
    res.set('Cache-Control', 'public, max-age=3600');
    res.type('text/plain').send([
      '# Pawil Ventures Limited', '', '> Construction and waterproofing company in Kenya, based in Kitengela and working in Nairobi and beyond.', '',
      '## Contact', `- Address: ${site.address}`, `- Phone: ${site.phone}`, `- Email: ${site.email}`, `- Hours: ${site.hours}`, '',
      '## Services', ...site.services.map((s) => link(s.title, `/services/${s.slug}`, s.excerpt)), '',
      '## Service areas', ...site.locations.map((l) => link(l.title, `/locations/${l.slug}`)), '',
      '## Projects', ...projects.items.map((p) => link(p.title, `/${p.slug}`, where(p))), '',
      ...(downloads.length ? ['## Downloads', ...downloads.map((d) => link(d.title, `/downloads/${d.slug}`, d.excerpt)), ''] : []),
      '## More', link('All projects', '/projects'), link('Blog', '/blog'), link('FAQs', '/faq'), link('Get a quote', '/get-a-quote'),
    ].join('\n'));
  } catch (e) { next(e); }
});

// IndexNow key file: Bing, Yandex and others fetch it to confirm that page announcements come from this site.
app.get(/^\/([0-9a-f]{32})\.txt$/, async (req, res, next) => {
  try {
    const { key } = await api('/api/public/indexnow-key');
    if (key !== req.params[0]) return next();
    res.type('text/plain').send(key);
  } catch { next(); }
});

// Built files. Names contain a hash, so they can be kept for a year. Scripts and styles are compressed once, at the
// highest setting, and kept in memory.
const packed = new Map();
const TYPES = { '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
app.use('/assets', (req, res, next) => {
  const type = TYPES[path.extname(req.path)];
  const encoding = type && encodingFor(req);
  if (!encoding) return next();
  const file = path.join(dist, 'assets', path.normalize(decodeURIComponent(req.path)).replace(/^([/\\])+/, ''));
  if (!file.startsWith(path.join(dist, 'assets')) || !existsSync(file)) return next();
  const key = `${encoding}:${file}`;
  if (!packed.has(key)) packed.set(key, pack(readFileSync(file), encoding, 11));
  res.set({ 'Content-Type': type, 'Content-Encoding': encoding, Vary: 'Accept-Encoding', 'Cache-Control': 'public, max-age=31536000, immutable' });
  res.send(packed.get(key));
});
app.use('/assets', express.static(`${dist}assets`, { immutable: true, maxAge: '1y', fallthrough: false }));
// Logo, icons and the default photos change only with a new release.
app.use('/brand', express.static(`${dist}brand`, { maxAge: '30d' }));
app.use('/.well-known', express.static(`${dist}.well-known`, { maxAge: '1h' }));
app.use(express.static(dist, { index: false, maxAge: '1h' }));

// ── The page's own code, found in the build manifest, so the browser fetches it alongside the main script
//    instead of after it. Every file in src/pages is a page, as in src/router.js. ──
const manifestFile = `${dist}.vite/manifest.json`;
const manifest = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, 'utf8')) : {};
const pageChunks = Object.keys(manifest)
  .filter((key) => key.startsWith('src/pages/') && !key.startsWith('src/pages/admin/'))
  .map((key) => {
    const parts = key.replace('src/pages/', '').replace(/\.vue$/, '').split('/');
    if (parts.at(-1) === 'index') parts.pop();
    const params = parts.filter((p) => p.startsWith('[')).length;
    const pattern = new RegExp(`^/${parts.map((p) => (p.startsWith('[') ? '[^/]+' : p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('/')}$`);
    return { key, pattern, params };
  })
  .sort((a, b) => a.params - b.params); // fixed addresses before [slug] ones
function preloadsFor(route) {
  const key = route === '/' ? 'src/views/Home.vue' : pageChunks.find((c) => c.pattern.test(route))?.key;
  if (!key || !manifest[key]) return '';
  const files = new Set();
  const styles = new Set();
  const walk = (name) => {
    const chunk = manifest[name];
    if (!chunk || chunk.isEntry || files.has(chunk.file)) return;
    files.add(chunk.file);
    (chunk.css || []).forEach((css) => styles.add(css));
    (chunk.imports || []).forEach(walk);
  };
  walk(key);
  return [...[...styles].map((f) => `<link rel="stylesheet" href="/${f}">`), ...[...files].map((f) => `<link rel="modulepreload" crossorigin href="/${f}">`)].join('');
}

// The three Poppins weights every page shows (Latin letters), fetched with the page instead of after the styles.
const fontPreloads = (existsSync(`${dist}assets`) ? readdirSync(`${dist}assets`) : [])
  .filter((f) => /^poppins-latin-(400|600|700)-normal-.*\.woff2$/.test(f))
  .map((f) => `<link rel="preload" as="font" type="font/woff2" href="/assets/${f}" crossorigin>`).join('');

// The site details are the same on every page: kept for 30 seconds.
const htmlCache = new Map();
const siteCache = { until: 0, data: null };
async function siteDetails() {
  if (Date.now() < siteCache.until && siteCache.data) return siteCache.data;
  siteCache.data = await api('/api/public/site');
  siteCache.until = Date.now() + 30000;
  return siteCache.data;
}
const imageSet = (src) => (src?.endsWith('-1280.webp') ? [640, 1280, 1920, 2560].map((w) => `${src.replace('-1280.webp', `-${w}.webp`)} ${w}w`).join(', ') : ''); // as in src/composables/useSite.js

// Every other address is a page of the app.
app.get('/{*page}', async (req, res, next) => {
  try {
    const path = req.path;
    const down = await maintenance();
    // The dashboard and its sign-in stay open, so that maintenance mode can be switched off again.
    const dashboard = /^\/(admin|pvl)(\/|$)/.test(path);
    if (down.enabled && !dashboard) {
      return res.status(503).set({ 'Retry-After': '3600', 'X-Robots-Tag': 'noindex' }).type('html').send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Back soon | Pawil Ventures</title><link rel="icon" href="/brand/favicon-192.png"></head><body style="margin:0;font-family:system-ui,sans-serif;background:#061c2e;color:#e8f1f7;display:grid;min-height:100vh;place-items:center;text-align:center;padding:24px"><main style="max-width:32rem"><img src="/brand/logo.png" alt="Pawil Ventures" width="107" height="60" style="height:60px;width:auto"><h1 style="font-size:1.8rem;margin:24px 0 12px">We will be back soon</h1><p style="line-height:1.6">${escapeHtml(down.message || '')}</p></main></body></html>`);
    }
    const bare = path.length > 1 ? path.replace(/\/+$/, '') || '/' : path;
    const search = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
    if (!dashboard) {
      const target = (await redirects()).get(bare.toLowerCase());
      if (target && target !== path) return res.redirect(301, target + search);
      if (bare !== path) return res.redirect(301, `/${bare.replace(/^\/+/, '')}${search}`);
      // Projects moved to the root of the site.
      const moved = bare.match(/^\/projects\/([\w-]+)$/);
      if (moved) return res.redirect(301, `/${moved[1]}${search}`);
    }
    const agent = req.get('user-agent') || '';
    const bot = AI_BOTS.find((name) => agent.includes(name));
    if (bot) {
      fetch(`${API}/api/internal/crawler`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-internal-secret': SECRET }, body: JSON.stringify({ bot, path }) }).catch(() => {});
    }

    let status = 200;
    let html = template();
    const nonce = randomBytes(16).toString('base64');
    const privatePage = /^\/(admin|pvl|newsletter)(\/|$)/.test(path);
    const cacheable = !privatePage && !search;
    const cached = cacheable ? htmlCache.get(bare) : null;
    if (cached && cached.until > Date.now()) {
      html = cached.html;
    } else if (privatePage) {
      res.set('X-Robots-Tag', 'noindex, follow');
    } else {
      // Each API answer is asked for once per page, shared by the head tags and the data put in the page.
      const asked = new Map();
      const once = (url) => { if (!asked.has(url)) asked.set(url, api(url)); return asked.get(url); };
      const urls = search ? [] : pageDataUrls(bare); // pages with filters (?page=2) load their own data
      const data = {};
      const [site] = await Promise.all([
        siteDetails().catch(() => null),
        ...urls.map((url) => once(url).then((value) => { data[url] = value; }, () => {})),
      ]);
      if (site) data['/api/public/site'] = site;
      let info = null;
      try {
        info = await describePage(path, once, BASE);
        if (info) html = injectHead(html, info, path, BASE, nonce);
        else status = 404;
      } catch (e) { status = e.status === 404 ? 404 : 200; }
      if (status === 200) {
        // The hero photo of the page, when the head tags know it, is fetched first.
        const hero = bare === '/'
          ? (data['/api/public/home']?.page?.hero_image || '/brand/hero-1280.webp')
          : info?.image && info.image.startsWith('/uploads/') ? info.image : null;
        const heroTag = hero ? `<link rel="preload" as="image" href="${escapeHtml(hero)}"${imageSet(hero) ? ` imagesrcset="${escapeHtml(imageSet(hero))}" imagesizes="100vw"` : ''} fetchpriority="high">` : '';
        const dataTag = `<script id="pv-data" type="application/json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
        html = html.replace(/<link rel="preload" as="image" href="\/brand\/hero-1280\.webp"[^>]*>/, '')
          .replace('</head>', `${fontPreloads}${heroTag}${preloadsFor(bare)}${dataTag}</head>`);
      }
      if (status === 200 && cacheable) htmlCache.set(bare, { html, until: Date.now() + 60000 });
    }
    html = html.replace(/<script\b/g, `<script nonce="${nonce}"`);
    res.set('Content-Security-Policy', [
      "default-src 'self'", `script-src 'nonce-${nonce}' 'strict-dynamic' https: 'self'`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://embed.tawk.to https://client.crisp.chat",
      // blob: is for the PDF reader (its worker and pages) and the floor-plan video made in the dashboard.
      "img-src 'self' data: blob: https:", "media-src 'self' blob:", "worker-src 'self' blob:", "font-src 'self' data: https://fonts.gstatic.com https://embed.tawk.to https://client.crisp.chat",
      "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://*.clarity.ms https://c.bing.com https://*.crisp.chat wss://*.crisp.chat https://*.tawk.to wss://*.tawk.to",
      "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://www.google.com https://maps.google.com https://challenges.cloudflare.com https://www.googletagmanager.com https://*.tawk.to https://*.crisp.chat",
      "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'self'",
    ].join('; '));
    res.status(status).set({ 'Cache-Control': 'no-cache', Vary: 'Accept-Encoding' }).type('html');
    const encoding = encodingFor(req);
    if (!encoding) return res.send(html);
    res.set('Content-Encoding', encoding).send(pack(Buffer.from(html), encoding, 5));
  } catch (e) { next(e); }
});

app.listen(Number(process.env.PORT) || 3000, process.env.HOST || '127.0.0.1', (error) => {
  if (error) throw error;
  console.log(`pawil-web on ${process.env.PORT || 3000}`);
  setTimeout(() => fetch(`http://127.0.0.1:${Number(process.env.PORT) || 3000}/`).catch(() => {}), 500);
});

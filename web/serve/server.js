// Production web server: serves the built app (dist), keeps the redirects, maintenance page, security
// headers, robots.txt, sitemap.xml and llms.txt the old server provided, and forwards /api and /uploads
// to the Node API when Nginx is not doing that.
// Environment: SITE_URL, API_BASE, INTERNAL_SECRET, HOST, PORT.
import express from 'express';
import http from 'node:http';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describePage, injectHead } from './seo.js';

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

// API and uploads (single-server and test setups). Nginx does this in production.
const forward = (req, res) => {
  if (req.originalUrl.startsWith('/api/internal')) return res.status(404).end();
  const target = new URL(API + req.originalUrl);
  const proxied = http.request(target, {
    method: req.method,
    headers: { ...req.headers, host: target.host, 'x-forwarded-for': req.ip || '' },
  }, (upstream) => { res.writeHead(upstream.statusCode, upstream.headers); upstream.pipe(res); });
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
  const rules = ['Allow: /', 'Disallow: /admin', 'Disallow: /api/', 'Disallow: /newsletter/'];
  const agents = ['*', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'PerplexityBot', 'Google-Extended'];
  res.type('text/plain').send(`${agents.map((a) => [`User-agent: ${a}`, ...rules].join('\n')).join('\n\n')}\n\nSitemap: ${BASE}/sitemap.xml\n`);
});

const STATIC_PAGES = ['/', '/about', '/why-choose-us', '/industries', '/testimonials', '/services', '/locations', '/projects', '/blog', '/contact', '/get-a-quote',
  '/book-a-visit', '/cost-estimator', '/company-profile', '/faq', '/privacy', '/terms', '/sitemap'];
app.get('/sitemap.xml', async (req, res, next) => {
  try {
    const [items, site] = await Promise.all([api('/api/public/sitemap'), api('/api/public/site')]);
    const pages = STATIC_PAGES.filter((p) => p !== '/company-profile' || site.hasProfile);
    if (site.counts.team) pages.push('/team');
    const entry = (path, updated, image) => ['<url>', `<loc>${xml(BASE + path)}</loc>`,
      updated ? `<lastmod>${new Date(updated).toISOString()}</lastmod>` : '',
      image ? `<image:image><image:loc>${xml(BASE + image)}</image:loc></image:image>` : '', '</url>'].join('');
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${pages.map((p) => entry(p)).join('\n')}
${items.map((i) => entry(i.path, i.updated_at, i.image)).join('\n')}
</urlset>`);
  } catch (e) { next(e); }
});

app.get('/llms.txt', async (req, res, next) => {
  try {
    const site = await api('/api/public/site');
    const link = (title, path, note = '') => `- [${title}](${BASE}${path})${note ? `: ${note}` : ''}`;
    res.type('text/plain').send([
      '# Pawil Ventures Limited', '', '> Construction and waterproofing company in Kenya, based in Kitengela and working in Nairobi and beyond.', '',
      '## Contact', `- Address: ${site.address}`, `- Phone: ${site.phone}`, `- Email: ${site.email}`, `- Hours: ${site.hours}`, '',
      '## Services', ...site.services.map((s) => link(s.title, `/services/${s.slug}`, s.excerpt)), '',
      '## Service areas', ...site.locations.map((l) => link(l.title, `/locations/${l.slug}`)), '',
      '## More', link('Projects', '/projects'), link('Blog', '/blog'), link('FAQs', '/faq'), link('Get a quote', '/get-a-quote'),
    ].join('\n'));
  } catch (e) { next(e); }
});

// Built files. Names contain a hash, so they can be kept for a year.
app.use('/assets', express.static(`${dist}assets`, { immutable: true, maxAge: '1y', fallthrough: false }));
app.use(express.static(dist, { index: false, maxAge: '1h' }));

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
    }
    const agent = req.get('user-agent') || '';
    const bot = AI_BOTS.find((name) => agent.includes(name));
    if (bot) {
      fetch(`${API}/api/internal/crawler`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-internal-secret': SECRET }, body: JSON.stringify({ bot, path }) }).catch(() => {});
    }

    let status = 200;
    let html = template();
    const nonce = randomBytes(16).toString('base64');
    if (/^\/(admin|pvl|newsletter)(\/|$)/.test(path)) {
      res.set('X-Robots-Tag', 'noindex, nofollow');
    } else {
      try {
        const info = await describePage(path, api, BASE);
        if (info) html = injectHead(html, info, path, BASE, nonce);
        else status = 404;
      } catch (e) { status = e.status === 404 ? 404 : 200; }
    }
    html = html.replace(/<script\b/g, `<script nonce="${nonce}"`);
    res.set('Content-Security-Policy', [
      "default-src 'self'", `script-src 'nonce-${nonce}' 'strict-dynamic' https: 'self'`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://embed.tawk.to https://client.crisp.chat",
      "img-src 'self' data: https:", "font-src 'self' data: https://fonts.gstatic.com https://embed.tawk.to https://client.crisp.chat",
      "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://*.clarity.ms https://c.bing.com https://*.crisp.chat wss://*.crisp.chat https://*.tawk.to wss://*.tawk.to",
      "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://www.google.com https://maps.google.com https://challenges.cloudflare.com https://www.googletagmanager.com https://*.tawk.to https://*.crisp.chat",
      "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'self'",
    ].join('; '));
    res.status(status).set('Cache-Control', 'no-cache').type('html').send(html);
  } catch (e) { next(e); }
});

app.listen(Number(process.env.PORT) || 3000, process.env.HOST || '127.0.0.1', (error) => {
  if (error) throw error;
  console.log(`pawil-web on ${process.env.PORT || 3000}`);
});

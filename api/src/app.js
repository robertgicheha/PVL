import cookieParser from 'cookie-parser';
import express from 'express';
import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import helmet from 'helmet';
import { config } from './config.js';
import { one } from './db.js';
import { blockIps, errorHandler, limiter, sameOrigin } from './middleware.js';
import admin from './routes/admin.js';
import auth from './routes/auth.js';
import engage from './routes/engage.js';
import forms from './routes/forms.js';
import publicRoutes from './routes/public.js';
import review from './routes/review.js';

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', config.trustProxy);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

const allowedOrigins = new Set([config.siteUrl, process.env.DASHBOARD_URL].filter(Boolean).map((u) => new URL(u).origin));
app.use((req, res, next) => {
  const origin = req.get('origin');
  if (origin && allowedOrigins.has(origin)) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Vary', 'Origin');
    res.set('Access-Control-Allow-Credentials', 'true');
    res.set('Access-Control-Allow-Headers', 'Content-Type, x-requested-with');
    res.set('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});



// Photos older than the 1920 and 2560 sizes: a request for a size that was never made gets the largest one there is
// (2400, then 1920, then 1280), so the page's list of sizes works for every photo.
app.get(/^\/uploads\/(.+)-(1920|2560)\.webp$/, (req, res, next) => {
  const stem = req.params[0];
  if (stem.includes('..')) return next();
  const file = (w) => path.join(config.uploadDir, `${stem}-${w}.webp`);
  if (existsSync(file(req.params[1]))) return next();
  const best = ['2560', '2400', '1920', '1280'].filter((w) => Number(w) < Number(req.params[1])).find((w) => existsSync(file(w)));
  if (!best) return next();
  res.set('Cache-Control', 'public, max-age=86400'); // a day, so a sharper copy added later is picked up
  res.sendFile(file(best));
});

// A replaced upload can leave pages pointing at the old file name. Serve the closest existing media file instead of a 404.
app.get(/^\/uploads\/media\/(.+)$/, (req, res, next) => {
  const name = req.params[0];
  if (name.includes('..')) return next();
  const wanted = path.join(config.uploadDir, 'media', name);
  if (existsSync(wanted)) return next();
  const match = name.match(/^(.*?)(?:-[0-9a-f]{8})?((?:-(?:640|1280|1920|2400|2560))?(?:\.(?:webp|png|jpe?g|mp4|webm)))$/i);
  if (!match) return next();
  const key = `${match[1].toLowerCase()}|${match[2].toLowerCase()}`;
  try {
    const dir = path.join(config.uploadDir, 'media');
    const candidate = readdirSync(dir)
      .filter((f) => {
        const m = f.match(/^(.*?)(?:-[0-9a-f]{8})?((?:-(?:640|1280|1920|2400|2560))?(?:\.(?:webp|png|jpe?g|mp4|webm)))$/i);
        return m && `${m[1].toLowerCase()}|${m[2].toLowerCase()}` === key;
      })
      .map((f) => ({ f, m: statSync(path.join(dir, f)).mtimeMs }))
      .sort((a, b) => a.m - b.m)
      .pop()?.f;
    if (!candidate) return next();
    res.set('Cache-Control', 'public, max-age=300'); // short, so the real fixed URL wins after content is updated
    return res.sendFile(path.join(dir, candidate));
  } catch { return next(); }
});
app.use('/uploads', express.static(config.uploadDir, {
  maxAge: '30d',
  immutable: true,
  fallthrough: false,
  setHeaders(res, filePath) {
    // Documents are meant to be read on the page. Served inline, never as an attachment, so a shared link opens the
    // reader rather than dropping a file into the visitor's downloads folder.
    if (/\.pdf$/i.test(filePath)) res.set('Content-Disposition', 'inline');
  },
}));

app.get('/api/health', async (req, res) => {
  try {
    await one('SELECT 1');
    res.json({ ok: true });
  } catch {
    res.status(503).json({ ok: false });
  }
});

const readJson = (limit) => express.json({ limit, verify: (req, res, buf) => { req.rawBody = buf; } });
const smallJson = readJson('600kb');
const pageJson = readJson('4mb'); // a page made in the visual builder is larger than an ordinary form
const jsonBody = (req, res, next) => (req.path.startsWith('/admin/page-builder') ? pageJson : smallJson)(req, res, next);
app.use('/api', blockIps, cookieParser(), jsonBody, (req, res, next) => {
  req.body ??= {};
  res.set('Cache-Control', 'no-store');
  next();
});

// Server-side rendering calls the public API from one address, so it gets a generous limit.
app.use('/api/public', limiter(3000, 5), publicRoutes);

// The crawler report is server-to-server and carries its own shared secret.
app.use('/api', (req, res, next) => (req.path === '/internal/crawler' || req.path === '/webhooks/whatsapp' || req.path.startsWith('/t/') ? next() : sameOrigin(req, res, next)));
app.use('/api/review', review);
app.use('/api/auth', auth);
app.use('/api/admin', limiter(600, 5), admin);
app.use('/api', engage);
app.use('/api', forms);

app.use((req, res) => res.status(404).json({ error: 'Not found' }));
app.use(errorHandler);

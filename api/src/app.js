import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { one } from './db.js';
import { blockIps, errorHandler, limiter, sameOrigin } from './middleware.js';
import admin from './routes/admin.js';
import auth from './routes/auth.js';
import engage from './routes/engage.js';
import forms from './routes/forms.js';
import publicRoutes from './routes/public.js';

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', config.trustProxy);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));

app.use('/uploads', express.static(config.uploadDir, { maxAge: '30d', immutable: true, fallthrough: false }));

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
app.use('/api/auth', auth);
app.use('/api/admin', limiter(600, 5), admin);
app.use('/api', engage);
app.use('/api', forms);

app.use((req, res) => res.status(404).json({ error: 'Not found' }));
app.use(errorHandler);

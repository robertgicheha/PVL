import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import { insert, one, query } from './db.js';
import { HttpError } from './lib/util.js';

const allowedOrigins = new Set([config.siteUrl, process.env.DASHBOARD_URL].filter(Boolean).map((u) => new URL(u).origin));

export const limiter = (limit, minutes) => rateLimit({
  windowMs: minutes * 60000,
  limit,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many requests. Please wait a few minutes and try again.' },
});

let blocked = { at: 0, set: new Set() };
export const resetBlockedCache = () => { blocked.at = 0; };

export async function blockIps(req, res, next) {
  if (Date.now() - blocked.at > 30000) {
    const rows = await query('SELECT ip FROM blocked_ips');
    blocked = { at: Date.now(), set: new Set(rows.map((r) => r.ip)) };
  }
  if (blocked.set.has(req.ip)) return res.status(403).json({ error: 'Access denied' });
  next();
}

/**
 * CSRF defence for cookie-authenticated writes: cookies are SameSite=Strict, a custom
 * header forces a CORS preflight (no CORS is enabled), and any Origin must be ours.
 */
export function sameOrigin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (req.get('x-requested-with') !== 'pawil' || (origin && !allowedOrigins.has(origin))) {
    return next(new HttpError(403, 'Request rejected'));
  }
  next();
}

/** Every request re-checks the session row, so revoking access takes effect immediately. */
export async function requireAuth(req, res, next) {
  let claims;
  try {
    claims = jwt.verify(req.cookies.pv_access || '', config.jwtSecret, { audience: 'access' });
  } catch {
    throw new HttpError(401, 'Please sign in');
  }
  const user = await one(`SELECT u.id, u.name, u.email, u.role, s.id AS session_id
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.id = ? AND s.revoked_at IS NULL AND s.expires_at > UTC_TIMESTAMP() AND u.active = 1`, [claims.sid]);
  if (!user) throw new HttpError(401, 'Your session has ended');
  req.user = user;
  res.on('finish', () => {
    if (req.method === 'GET' && res.statusCode < 400) return;
    insert('access_logs', {
      user_id: user.id, method: req.method, path: req.originalUrl.split('?')[0].slice(0, 300),
      status: res.statusCode, ip: req.ip,
    }).catch(() => {});
  });
  next();
}

export const requireRole = (...roles) => (req, res, next) => {
  if (req.user.role !== 'admin' && !roles.includes(req.user.role)) {
    throw new HttpError(403, 'Your role does not allow this');
  }
  next();
};

export function errorHandler(error, req, res, next) { // eslint-disable-line no-unused-vars
  if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'That value is already taken' });
  if (error.name === 'MulterError') return res.status(400).json({ error: 'File too large or unexpected upload' });
  const status = error.status || 500;
  if (status >= 500) console.error(error);
  res.status(status).json({
    error: status >= 500 && !(error instanceof HttpError) ? 'Something went wrong' : error.message,
    fields: error.fields,
  });
}

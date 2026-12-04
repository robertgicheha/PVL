import { hash, verify } from '@node-rs/argon2';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { Secret, TOTP } from 'otpauth';
import QRCode from 'qrcode';
import { config } from '../config.js';
import { getSetting, insert, one, query, update } from '../db.js';
import { limiter, requireAuth } from '../middleware.js';
import { emailConfigured, sendMail } from '../services/mailer.js';
import { clip, decrypt, encrypt, HttpError, sha256, sqlDate, token } from '../lib/util.js';

export const hashPassword = (password) => hash(password); // argon2id by default

export function checkPasswordStrength(password) {
  if (typeof password !== 'string' || password.length < 12 || password.length > 200) {
    throw new HttpError(400, 'Use a password of at least 12 characters', { password: 'At least 12 characters' });
  }
}

export const securityDefaults = { maxAttempts: 5, lockMinutes: 15, sessionDays: 7 };
const securitySettings = async () => ({ ...securityDefaults, ...(await getSetting('security', {})) });

const router = Router();
// Used to spend the same time on unknown emails as on real ones.
const dummyHash = await hash(token());

function record(req, user, email, success, reason) {
  return insert('login_history', {
    user_id: user?.id || null, email, success, reason, ip: req.ip, user_agent: clip(req.get('user-agent'), 300),
  });
}

function totpFor(user, secret) {
  return new TOTP({ issuer: 'Pawil Ventures', label: user.email, secret: Secret.fromBase32(secret) });
}

const cookie = (maxAge, path) => ({
  httpOnly: true, secure: config.production, sameSite: 'strict', path, maxAge,
});

// "Remember me": a remembered sign-in keeps its cookies after the browser closes, for the number of days in the
// security settings. Otherwise the cookies end with the browser session, and the server ends it after 12 hours anyway.
// The choice travels as a prefix on the refresh token, which is hashed whole, so the visitor cannot edit it.
async function startSession(req, res, user, expiresAt, remember) {
  const refresh = `${remember ? 'r' : 's'}.${token(32)}`;
  const sid = await insert('sessions', {
    user_id: user.id, token_hash: sha256(refresh), ip: req.ip,
    user_agent: clip(req.get('user-agent'), 300), expires_at: sqlDate(expiresAt),
  });
  const access = jwt.sign({ sid }, config.jwtSecret, { audience: 'access', expiresIn: '15m' });
  res.cookie('pv_access', access, cookie(remember ? 15 * 60000 : undefined, '/api'));
  res.cookie('pv_refresh', refresh, cookie(remember ? new Date(expiresAt) - Date.now() : undefined, '/api/auth'));
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

router.post('/login', limiter(10, 15), async (req, res) => {
  const email = clip(req.body.email, 190).toLowerCase();
  const password = String(req.body.password || '').slice(0, 200);
  const user = await one('SELECT * FROM users WHERE email = ?', [email]);
  const locked = user?.locked_until && new Date(user.locked_until) > new Date();
  const valid = await verify(user?.password_hash || dummyHash, password);
  if (!user || !user.active || locked || !valid) {
    await record(req, user, email, 0, locked ? 'locked' : !user?.active ? 'unknown or disabled' : 'bad password');
    if (user && !locked && !valid) {
      const { maxAttempts, lockMinutes } = await securitySettings();
      const failed = user.failed_attempts + 1;
      await update('users', user.id, failed >= maxAttempts
        ? { failed_attempts: 0, locked_until: sqlDate(Date.now() + lockMinutes * 60000) }
        : { failed_attempts: failed });
    }
    throw new HttpError(401, 'Email or password is incorrect, or the account is temporarily locked');
  }

  const pending = jwt.sign({ uid: user.id, remember: req.body.remember === true }, config.jwtSecret, { audience: 'totp', expiresIn: '5m' });
  if (user.totp_enabled) return res.json({ step: 'totp', pending });

  // 2FA is mandatory: the first sign-in enrols an authenticator app.
  const secret = new Secret({ size: 20 }).base32;
  await update('users', user.id, { totp_secret: encrypt(Buffer.from(secret)).toString('base64') });
  const qr = await QRCode.toDataURL(totpFor(user, secret).toString());
  res.json({ step: 'enrol', pending, qr, secret });
});

router.post('/totp', limiter(10, 15), async (req, res) => {
  let claims;
  try {
    claims = jwt.verify(String(req.body.pending || ''), config.jwtSecret, { audience: 'totp' });
  } catch {
    throw new HttpError(401, 'That sign-in attempt expired. Start again.');
  }
  const user = await one('SELECT * FROM users WHERE id = ? AND active = 1', [claims.uid]);
  if (!user?.totp_secret || (user.locked_until && new Date(user.locked_until) > new Date())) {
    throw new HttpError(401, 'Sign-in not allowed');
  }
  const secret = decrypt(Buffer.from(user.totp_secret, 'base64')).toString();
  const code = String(req.body.code || '').replace(/\D/g, '');
  const delta = totpFor(user, secret).validate({ token: code, window: 1 });
  const step = delta === null ? null : Math.floor(Date.now() / 30000) + delta;
  if (step === null || step <= Number(user.totp_last_step || 0)) {
    await record(req, user, user.email, 0, 'bad 2FA code');
    const { maxAttempts, lockMinutes } = await securitySettings();
    const failed = user.failed_attempts + 1;
    await update('users', user.id, failed >= maxAttempts
      ? { failed_attempts: 0, locked_until: sqlDate(Date.now() + lockMinutes * 60000) }
      : { failed_attempts: failed });
    throw new HttpError(401, 'That code is not valid');
  }
  await update('users', user.id, { totp_enabled: 1, totp_last_step: step, failed_attempts: 0, locked_until: null });
  await record(req, user, user.email, 1, 'signed in');
  const { sessionDays } = await securitySettings();
  const lifetime = claims.remember ? sessionDays * 86400000 : 12 * 3600000;
  res.json({ user: await startSession(req, res, user, new Date(Date.now() + lifetime), claims.remember) });
});

// Refresh-token rotation: each refresh token works once. Reuse revokes all of that user's sessions.
router.post('/refresh', limiter(60, 15), async (req, res) => {
  const row = await one(`SELECT s.id AS sid, s.revoked_at, s.expires_at, u.* FROM sessions s
    JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`, [sha256(req.cookies.pv_refresh || '')]);
  if (!row) throw new HttpError(401, 'Please sign in');
  const claim = await query(
    'UPDATE sessions SET revoked_at = UTC_TIMESTAMP() WHERE id = ? AND revoked_at IS NULL', [row.sid]);
  if (!claim.affectedRows) {
    await query('UPDATE sessions SET revoked_at = UTC_TIMESTAMP() WHERE user_id = ? AND revoked_at IS NULL', [row.id]);
    throw new HttpError(401, 'Please sign in again');
  }
  if (!row.active || new Date(row.expires_at) < new Date()) throw new HttpError(401, 'Please sign in');
  // The original expiry is kept, so a session cannot be extended forever.
  const remember = !req.cookies.pv_refresh.startsWith('s.');
  res.json({ user: await startSession(req, res, row, row.expires_at, remember) });
});

router.post('/logout', async (req, res) => {
  await query('UPDATE sessions SET revoked_at = UTC_TIMESTAMP() WHERE token_hash = ? AND revoked_at IS NULL',
    [sha256(req.cookies.pv_refresh || '')]);
  res.clearCookie('pv_access', { path: '/api' });
  res.clearCookie('pv_refresh', { path: '/api/auth' });
  res.json({ ok: true });
});

// Password reset by email. The link is signed with the current password hash, so it works once only: after the
// password changes it no longer verifies. Nothing about the link is stored in the database.
const RESET_MINUTES = 30;
const resetKey = (user) => `${config.jwtSecret}.${user.password_hash}`;

router.post('/forgot', limiter(5, 15), async (req, res) => {
  // Checked before the account is looked up, so the reply reveals nothing about who has one.
  if (!(await emailConfigured())) {
    throw new HttpError(503, 'Email is not set up on this website yet. Ask your administrator to reset your password.');
  }
  const email = clip(req.body.email, 190).toLowerCase();
  const user = await one('SELECT * FROM users WHERE email = ? AND active = 1', [email]);
  if (user) {
    const reset = jwt.sign({ uid: user.id }, resetKey(user), { audience: 'reset', expiresIn: `${RESET_MINUTES}m` });
    // The token goes after the # so that it never reaches a server log. Sending is not awaited, so the reply takes no longer for a real account.
    sendMail({
      to: user.email,
      subject: 'Reset your Pawil Ventures dashboard password',
      text: `Hello ${user.name},\n\nUse this link to choose a new password. It works once and expires in ${RESET_MINUTES} minutes.\n\n`
        + `${config.siteUrl}/admin/reset-password#token=${reset}\n\n`
        + 'If you did not ask for this, ignore this email. Your password has not changed.',
    }).catch((error) => console.error('password reset email', error.message));
  }
  res.json({ ok: true });
});

router.post('/reset', limiter(10, 15), async (req, res) => {
  const supplied = String(req.body.token || '');
  const expired = new HttpError(400, 'This reset link is not valid or has expired. Ask for a new one.');
  const uid = jwt.decode(supplied)?.uid;
  const user = Number.isInteger(uid) ? await one('SELECT * FROM users WHERE id = ? AND active = 1', [uid]) : null;
  if (!user) throw expired;
  try {
    jwt.verify(supplied, resetKey(user), { audience: 'reset' });
  } catch {
    throw expired;
  }
  checkPasswordStrength(req.body.password);
  // Two-factor sign-in is kept: access to the mailbox alone is not enough to get in.
  await update('users', user.id, { password_hash: await hashPassword(req.body.password), failed_attempts: 0, locked_until: null });
  await query('UPDATE sessions SET revoked_at = UTC_TIMESTAMP() WHERE user_id = ? AND revoked_at IS NULL', [user.id]);
  await record(req, user, user.email, 1, 'password reset');
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));

router.post('/password', requireAuth, limiter(5, 15), async (req, res) => {
  const user = await one('SELECT * FROM users WHERE id = ?', [req.user.id]);
  if (!(await verify(user.password_hash, String(req.body.current || '')))) {
    throw new HttpError(400, 'Current password is incorrect');
  }
  checkPasswordStrength(req.body.password);
  await update('users', user.id, { password_hash: await hashPassword(req.body.password) });
  await query('UPDATE sessions SET revoked_at = UTC_TIMESTAMP() WHERE user_id = ? AND id <> ? AND revoked_at IS NULL',
    [user.id, req.user.session_id]);
  res.json({ ok: true });
});

export default router;

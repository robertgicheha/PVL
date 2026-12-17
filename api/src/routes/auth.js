import { randomInt } from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { Secret, TOTP } from 'otpauth';
import QRCode from 'qrcode';
import { config } from '../config.js';
import { getSetting, insert, one, query, update } from '../db.js';
import { limiter, requireAuth } from '../middleware.js';
import { emailConfigured, sendMail } from '../services/mailer.js';
import { alert, deviceName } from '../services/alerts.js';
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

async function record(req, user, email, success, reason) {
  await insert('login_history', {
    user_id: user?.id || null, email, success, reason, ip: req.ip, user_agent: clip(req.get('user-agent'), 300),
  });
  // Dashboard notifications: the admins hear about every sign-in, failure and password reset; the person
  // themselves gets a "was this you?" note for their own sign-ins and password resets.
  const device = deviceName(req.get('user-agent'));
  const where = `${device}${req.ip ? `, IP ${req.ip}` : ''}`;
  const meta = { Account: email, Device: device, 'IP address': req.ip, Result: reason };
  const who = user ? { id: user.id, name: user.name, email: user.email } : null;
  if (!success) {
    return alert('login_failed', { title: `Failed sign-in: ${email || 'unknown account'}`, body: `${reason[0].toUpperCase()}${reason.slice(1)}. ${where}.`, link: '/admin/security', meta, req });
  }
  const type = reason === 'password reset' ? 'password_reset' : reason === 'account set up' ? 'account_setup' : 'login';
  const name = user?.name || email;
  const title = type === 'password_reset' ? `${name} reset their password` : type === 'account_setup' ? `${name} finished setting up their account` : `${name} signed in${reason.includes('recovery') ? ' with a recovery code' : ''}`;
  await alert(type, { title, body: `${where}.`, link: type === 'account_setup' ? '/admin/users' : '/admin/security', meta, actor: who, req });
  if (user && type !== 'account_setup') {
    await alert(type, { title: type === 'login' ? `You signed in${reason.includes('recovery') ? ' with a recovery code' : ''}` : 'Your password was reset', body: `${where}. If this was not you, change your password and tell the administrator.`, link: '/admin/account', meta, req, to: [user.id] });
  }
}
async function lockedAlert(req, user) {
  const { lockMinutes } = await securitySettings();
  await alert('account_locked', { title: `${user.name || user.email} was locked out for ${lockMinutes} minutes`, body: `Too many wrong passwords or codes. ${deviceName(req.get('user-agent'))}, IP ${req.ip}.`, link: '/admin/security', meta: { Account: user.email, 'IP address': req.ip }, req });
}

function totpFor(user, secret) {
  return new TOTP({ issuer: 'Pawil Ventures', label: user.email, secret: Secret.fromBase32(secret) });
}

/* ---------- Recovery codes: eight one-time codes, kept only as hashes ---------- */
const CODE_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789';
export function makeRecoveryCodes() {
  const plain = Array.from({ length: 8 }, () => {
    const raw = Array.from({ length: 8 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
    return `${raw.slice(0, 4)}-${raw.slice(4)}`;
  });
  return { plain, stored: JSON.stringify(plain.map((c) => sha256(c.replace('-', '')))) };
}
export function readCodes(user) {
  try { return JSON.parse(user.recovery_codes || '[]'); } catch { return []; }
}

const crossSite = config.production && config.siteUrl && !/localhost|127\.0\.0\.1/.test(config.siteUrl);
const cookie = (maxAge, path) => ({
  httpOnly: true, secure: config.production, sameSite: crossSite ? 'none' : 'lax', path, maxAge,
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
  // "email" may also be the username chosen during account setup.
  const email = clip(req.body.email, 190).toLowerCase();
  const password = String(req.body.password || '').slice(0, 200);
  const user = await one('SELECT * FROM users WHERE email = ? OR (username IS NOT NULL AND LOWER(username) = ?)', [email, email]);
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
      if (failed >= maxAttempts) await lockedAlert(req, user);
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
  // A recovery code (xxxx-xxxx) works once, in place of the app's code, when the phone is lost.
  const typed = String(req.body.code || '').trim().toLowerCase();
  if (user.totp_enabled && /^[a-z0-9]{4}-?[a-z0-9]{4}$/.test(typed) && !/^\d{6}$/.test(typed)) {
    const codes = readCodes(user);
    const hashed = sha256(typed.replace('-', ''));
    if (codes.includes(hashed)) {
      await update('users', user.id, { recovery_codes: JSON.stringify(codes.filter((c) => c !== hashed)), failed_attempts: 0, locked_until: null });
      await record(req, user, user.email, 1, 'signed in with a recovery code');
      const { sessionDays } = await securitySettings();
      const lifetime = claims.remember ? sessionDays * 86400000 : 12 * 3600000;
      return res.json({ user: await startSession(req, res, user, new Date(Date.now() + lifetime), claims.remember), recoveryLeft: codes.length - 1 });
    }
  }
  const code = typed.replace(/\D/g, '');
  const delta = totpFor(user, secret).validate({ token: code, window: 1 });
  const step = delta === null ? null : Math.floor(Date.now() / 30000) + delta;
  if (step === null || step <= Number(user.totp_last_step || 0)) {
    await record(req, user, user.email, 0, 'bad 2FA code');
    const { maxAttempts, lockMinutes } = await securitySettings();
    const failed = user.failed_attempts + 1;
    await update('users', user.id, failed >= maxAttempts
      ? { failed_attempts: 0, locked_until: sqlDate(Date.now() + lockMinutes * 60000) }
      : { failed_attempts: failed });
    if (failed >= maxAttempts) await lockedAlert(req, user);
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

/* ---------- Account setup for a new person (an editor, sales staff or another admin) ----------
   The admin adds the person under Users and roles and sends them the setup link. On the setup page they choose their
   name, username and password, connect an authenticator app (2FA) and save eight recovery codes, all in one go.
   The link is signed with the account's current (random) password hash, so it stops working once setup is done. */
const SETUP_HOURS = 72;
export function setupLink(user) {
  const signed = jwt.sign({ uid: user.id }, resetKey(user), { audience: 'setup', expiresIn: `${SETUP_HOURS}h` });
  return `${config.siteUrl}/admin/setup#token=${signed}`;
}
async function setupUser(supplied) {
  const expired = new HttpError(400, 'This setup link is not valid or has expired. Ask your administrator for a new one.');
  const uid = jwt.decode(String(supplied || ''))?.uid;
  const user = Number.isInteger(uid) ? await one('SELECT * FROM users WHERE id = ? AND active = 1 AND setup_pending = 1', [uid]) : null;
  if (!user) throw expired;
  try { jwt.verify(String(supplied), resetKey(user), { audience: 'setup' }); } catch { throw expired; }
  return user;
}
const USERNAME = /^[a-z0-9][a-z0-9._-]{2,29}$/;

router.post('/setup/check', limiter(20, 15), async (req, res) => {
  const user = await setupUser(req.body.token);
  res.json({ name: user.name, email: user.email, role: user.role, username: user.username || user.email.split('@')[0].toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 30) });
});

router.post('/setup/authenticator', limiter(10, 15), async (req, res) => {
  const user = await setupUser(req.body.token);
  const secret = new Secret({ size: 20 }).base32;
  await update('users', user.id, { totp_secret: encrypt(Buffer.from(secret)).toString('base64'), totp_enabled: 0 });
  res.json({ qr: await QRCode.toDataURL(totpFor(user, secret).toString()), secret });
});

router.post('/setup/finish', limiter(10, 15), async (req, res) => {
  const user = await setupUser(req.body.token);
  const fields = {};
  const name = clip(req.body.name, 120);
  const username = clip(req.body.username, 30).toLowerCase();
  if (!name) fields.name = 'Enter your name';
  if (!USERNAME.test(username)) fields.username = '3 to 30 letters, numbers, dots, dashes or underscores, starting with a letter or number';
  else if (await one('SELECT id FROM users WHERE id <> ? AND (LOWER(username) = ? OR email = ?)', [user.id, username, username])) fields.username = 'That username is taken';
  const password = String(req.body.password || '');
  if (password.length < 12 || password.length > 200) fields.password = 'At least 12 characters';
  else if (password.toLowerCase().includes(username) || password.toLowerCase().includes(user.email.split('@')[0].toLowerCase())) fields.password = 'Do not use your username or email in the password';
  if (Object.keys(fields).length) throw new HttpError(400, 'Please check the highlighted fields', fields);

  if (!user.totp_secret) throw new HttpError(400, 'Connect your authenticator app first');
  const secret = decrypt(Buffer.from(user.totp_secret, 'base64')).toString();
  const delta = totpFor(user, secret).validate({ token: String(req.body.code || '').replace(/\D/g, ''), window: 1 });
  if (delta === null) throw new HttpError(400, 'That code is not valid. Type the 6-digit code your app shows now.', { code: 'Not valid' });

  const codes = makeRecoveryCodes();
  await update('users', user.id, {
    name, username, job_title: clip(req.body.job_title, 120) || null, password_hash: await hashPassword(password),
    totp_enabled: 1, totp_last_step: Math.floor(Date.now() / 30000) + delta, recovery_codes: codes.stored,
    setup_pending: 0, failed_attempts: 0, locked_until: null,
  });
  await record(req, user, user.email, 1, 'account set up');
  const fresh = await one('SELECT * FROM users WHERE id = ?', [user.id]);
  const remember = req.body.remember === true;
  const { sessionDays } = await securitySettings();
  const session = await startSession(req, res, fresh, new Date(Date.now() + (remember ? sessionDays * 86400000 : 12 * 3600000)), remember);
  res.json({ user: session, recoveryCodes: codes.plain });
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
  const device = `${deviceName(req.get('user-agent'))}, IP ${req.ip}`;
  await alert('password_changed', { title: `${user.name} changed their password`, body: `${device}. Their other sessions were signed out.`, link: '/admin/security', actor: user, req, meta: { Account: user.email, 'IP address': req.ip } });
  await alert('password_changed', { title: 'Your password was changed', body: `${device}. Other devices were signed out. If this was not you, tell the administrator now.`, link: '/admin/account', to: [user.id], req });
  res.json({ ok: true });
});

export default router;

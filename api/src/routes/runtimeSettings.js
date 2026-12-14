// Dashboard settings for email, WhatsApp, AI, chat and the .env files. Admin only.
import { existsSync } from 'node:fs';
import { copyFile, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { verify } from '@node-rs/argon2';
import { Router } from 'express';
import { config, ROOT } from '../config.js';
import { getSetting, one, setSetting } from '../db.js';
import { limiter, requireRole } from '../middleware.js';
import { clip, HttpError, isEmail } from '../lib/util.js';
import { generate } from '../services/ai.js';
import { sendMail, verifySmtp } from '../services/mailer.js';
import { getGroup, saveGroup, viewGroup } from '../services/runtime.js';

const router = Router();
router.use(requireRole());

router.get('/runtime', async (req, res) => {
  const site = await getSetting('site', {});
  res.json({
    email: await viewGroup('email'), whatsapp: await viewGroup('whatsapp'), ai: await viewGroup('ai'), integrations: await viewGroup('integrations'), metrics: await viewGroup('metrics'),
    chat: {
      chatProvider: site.chatProvider || 'none', chatWelcome: site.chatWelcome || '', chatOffline: site.chatOffline || '',
      tawkId: site.tawkId || '', crispId: site.crispId || '', tawkAdminWidget: Boolean(site.tawkAdminWidget),
    },
    webhookUrl: `${config.siteUrl}/api/webhooks/whatsapp`,
  });
});

const checkEmails = (list) => {
  const bad = String(list).split(',').map((s) => s.trim()).filter(Boolean).filter((e) => !isEmail(e));
  if (bad.length) throw new HttpError(400, `Not a valid email address: ${bad[0]}`);
};

router.put('/email', async (req, res) => {
  if (req.body.port && !/^\d{2,5}$/.test(String(req.body.port))) throw new HttpError(400, 'Port must be a number such as 587', { port: 'Number' });
  checkEmails(req.body.alertEmails || '');
  if (req.body.replyTo) checkEmails(req.body.replyTo);
  await saveGroup('email', req.body, req.body.clear || []);
  res.json({ ok: true });
});

router.post('/email/verify', limiter(10, 10), async (req, res) => {
  try { await verifySmtp(); } catch (error) { throw new HttpError(400, `Could not log in to the mail server: ${error.message}`); }
  res.json({ ok: true });
});

router.post('/email/test', limiter(10, 10), async (req, res) => {
  const to = clip(req.body.to, 190);
  if (!isEmail(to)) throw new HttpError(400, 'Enter a valid email address');
  try {
    await sendMail({ to, subject: 'Pawil Ventures test email', text: 'This is a test message from your Pawil Ventures dashboard. Email sending works.' });
  } catch (error) { throw new HttpError(400, `Sending failed: ${error.message}`); }
  res.json({ ok: true });
});

router.put('/whatsapp', async (req, res) => {
  await saveGroup('whatsapp', req.body, req.body.clear || []);
  res.json({ ok: true });
});

router.post('/whatsapp/check', limiter(10, 10), async (req, res) => {
  const cfg = await getGroup('whatsapp');
  if (!cfg.token || !cfg.phoneId) throw new HttpError(400, 'Save the access token and phone number ID first');
  const base = config.env.WHATSAPP_API_BASE || 'https://graph.facebook.com/v21.0';
  const reply = await fetch(`${base}/${cfg.phoneId}?fields=display_phone_number,verified_name,quality_rating`, {
    headers: { Authorization: `Bearer ${cfg.token}` }, signal: AbortSignal.timeout(15000),
  });
  if (!reply.ok) throw new HttpError(400, `WhatsApp refused the details (${reply.status}). Check the token and phone number ID.`);
  res.json(await reply.json());
});

router.put('/integrations', async (req, res) => {
  await saveGroup('integrations', req.body, req.body.clear || []);
  res.json({ ok: true });
});

router.put('/metrics', async (req, res) => {
  const key = String(req.body.googleServiceAccount || '').trim();
  if (key) {
    let account;
    try { account = JSON.parse(key); } catch { throw new HttpError(400, 'The Google key must be the whole JSON file, pasted in', { googleServiceAccount: 'Not JSON' }); }
    if (!account.private_key || !account.client_email || !account.token_uri) throw new HttpError(400, 'That JSON file is not a service account key', { googleServiceAccount: 'Wrong file' });
  }
  if (req.body.ga4PropertyId && !/^\d{6,12}$/.test(String(req.body.ga4PropertyId).trim())) throw new HttpError(400, 'The GA4 property ID is a number such as 412345678 (Admin > Property details)', { ga4PropertyId: 'Numbers only' });
  for (const field of ['gscSiteUrl', 'bingSiteUrl']) {
    const v = String(req.body[field] || '').trim();
    if (v && !/^(https:\/\/\S+\/|sc-domain:[\w.-]+)$/.test(v)) throw new HttpError(400, 'Use the address exactly as in the tool, such as https://pawilventures.com/ or sc-domain:pawilventures.com', { [field]: 'Format' });
  }
  await saveGroup('metrics', req.body, req.body.clear || []);
  res.json({ ok: true });
});

router.put('/ai', async (req, res) => {
  if (!['anthropic', 'openai', 'gemini'].includes(req.body.provider)) throw new HttpError(400, 'Choose a provider', { provider: 'Required' });
  if (req.body.baseUrl && !/^https:\/\//.test(req.body.baseUrl)) throw new HttpError(400, 'The base URL must start with https://', { baseUrl: 'https only' });
  await saveGroup('ai', req.body, req.body.clear || []);
  res.json({ ok: true });
});

router.post('/ai/test', limiter(10, 10), async (req, res) => {
  const out = await generate({ kind: 'subject', prompt: 'A short email telling clients our office is open Monday to Friday.' });
  res.json({ ok: true, sample: (out.subjects || [])[0] || '' });
});

router.put('/chat', async (req, res) => {
  const provider = ['none', 'builtin', 'tawk', 'crisp'].includes(req.body.chatProvider) ? req.body.chatProvider : 'none';
  const id = (v) => {
    const value = clip(v, 120);
    if (value && !/^[\w\-/]+$/.test(value)) throw new HttpError(400, 'Chat IDs may contain only letters, numbers, dashes, underscores and a slash');
    return value;
  };
  const site = await getSetting('site', {});
  await setSetting('site', {
    ...site, chatProvider: provider, chatWelcome: clip(req.body.chatWelcome, 200), chatOffline: clip(req.body.chatOffline, 200),
    tawkId: id(req.body.tawkId), crispId: id(req.body.crispId), tawkAdminWidget: Boolean(req.body.tawkAdminWidget),
  });
  res.json({ ok: true });
});

/* ---------- .env files ---------- */

// [key, label, group, secret?, help?]
const API_KEYS = [
  ['SITE_URL', 'Public website address', 'Server', false, 'Used in links inside emails. Must start with https:// in production.'],
  ['PORT', 'API port', 'Server'], ['TRUST_PROXY', 'Proxies in front of the API', 'Server', false, '1 behind Nginx or Cloudflare, 0 when exposed directly.'],
  ['DB_HOST', 'Database host', 'Database'], ['DB_PORT', 'Database port', 'Database'], ['DB_USER', 'Database user', 'Database'],
  ['DB_PASSWORD', 'Database password', 'Database', true], ['DB_NAME', 'Database name', 'Database'],
  ['JWT_SECRET', 'Sign-in token secret', 'Secrets', true, 'Changing it signs everyone out.'],
  ['DATA_KEY', 'Encryption key', 'Secrets', true, 'DANGER: changing it makes existing backups, 2FA enrolments and saved passwords for email, WhatsApp and AI unreadable.'],
  ['INTERNAL_SECRET', 'Shared secret with the website', 'Secrets', true, 'Must equal NUXT_INTERNAL_SECRET in the website file.'],
  ['TURNSTILE_SECRET', 'Cloudflare Turnstile secret (fallback)', 'Integrations', true, 'A value saved on Settings > Integrations is not needed when this is set.'],
  ['RECAPTCHA_SECRET', 'Google reCAPTCHA secret (fallback)', 'Integrations', true, 'A value saved on Settings > Integrations is not needed when this is set.'],
  ['GOOGLE_SERVICE_ACCOUNT_FILE', 'Google service account file path', 'Integrations'], ['GA4_PROPERTY_ID', 'GA4 property ID', 'Integrations'],
  ['GSC_SITE_URL', 'Search Console property', 'Integrations'],
  ['BACKUP_DIR', 'Backup folder', 'Backups'], ['BACKUP_RETENTION_DAYS', 'Days to keep backups', 'Backups'],
  ['WEB_ENV_FILE', 'Path of the website env file', 'Server', false, 'Only needed if it is not ../web/.env.'],
];
const WEB_KEYS = [
  ['NUXT_PUBLIC_SITE_URL', 'Public website address', 'Website'], ['NUXT_API_BASE', 'API address the website calls', 'Website'],
  ['NUXT_INTERNAL_SECRET', 'Shared secret with the API', 'Website', true, 'Must equal INTERNAL_SECRET in the API file.'],
];
const FILES = {
  api: { keys: API_KEYS, path: () => path.join(ROOT, '.env') },
  web: { keys: WEB_KEYS, path: () => path.resolve(config.env.WEB_ENV_FILE || path.join(ROOT, '..', 'web', '.env')) },
};

function parseEnv(text) {
  const values = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (m) values[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return values;
}

router.get('/env', async (req, res) => {
  const out = {};
  for (const [name, file] of Object.entries(FILES)) {
    const where = file.path();
    const values = existsSync(where) ? parseEnv(await readFile(where, 'utf8')) : {};
    out[name] = {
      path: where, exists: existsSync(where),
      fields: file.keys.map(([key, label, group, secret = false, help = '']) => ({
        key, label, group, secret, help, ...(secret ? { set: Boolean(values[key]) } : { value: values[key] ?? '' }),
      })),
    };
  }
  res.json({ ...out, note: 'Changes are written to the files now but take effect after the API and the website are restarted.' });
});

router.put('/env', limiter(10, 15), async (req, res) => {
  // Re-enter the password: this screen can lock everyone out if misused.
  const user = await one('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
  if (!req.body.password || !(await verify(user.password_hash, String(req.body.password)))) {
    throw new HttpError(403, 'Your password is not correct', { password: 'Incorrect' });
  }
  const summary = {};
  for (const [name, file] of Object.entries(FILES)) {
    const changes = Object.entries(req.body[name] || {}).filter(([key, v]) => file.keys.some(([k]) => k === key) && typeof v === 'string');
    const apply = changes.map(([key, raw]) => {
      const meta = file.keys.find(([k]) => k === key);
      const value = raw.trim();
      if (/[\r\n]/.test(value)) throw new HttpError(400, `${key} cannot contain line breaks`);
      if (meta[3] && value === '') return null; // blank secret = keep
      if (['JWT_SECRET', 'DATA_KEY', 'INTERNAL_SECRET', 'NUXT_INTERNAL_SECRET'].includes(key) && value.length < 32) throw new HttpError(400, `${key} must be at least 32 characters`);
      if (key === 'DATA_KEY' && !req.body.confirmDataKey) throw new HttpError(400, 'Tick the box to confirm you understand that changing DATA_KEY makes existing backups and 2FA unreadable');
      if (/^(PORT|DB_PORT|TRUST_PROXY|BACKUP_RETENTION_DAYS)$/.test(key) && !/^\d+$/.test(value)) throw new HttpError(400, `${key} must be a number`);
      if (/URL$|BASE$/.test(key) && value && !/^https?:\/\//.test(value)) throw new HttpError(400, `${key} must start with http:// or https://`);
      return [key, value];
    }).filter(Boolean);
    if (!apply.length) continue;
    const where = file.path();
    const text = existsSync(where) ? await readFile(where, 'utf8') : '';
    if (text) await copyFile(where, `${where}.bak`);
    let next = text;
    for (const [key, value] of apply) {
      const line = `${key}=${/[\s#"']/.test(value) ? JSON.stringify(value) : value}`;
      const pattern = new RegExp(`^\\s*${key}\\s*=.*$`, 'm');
      next = pattern.test(next) ? next.replace(pattern, () => line) : `${next}${next && !next.endsWith('\n') ? '\n' : ''}${line}\n`;
    }
    await writeFile(where, next, { mode: 0o600 });
    summary[name] = apply.map(([key]) => key);
  }
  res.json({ ok: true, changed: summary, restart: Object.keys(summary).length > 0 });
});

export default router;

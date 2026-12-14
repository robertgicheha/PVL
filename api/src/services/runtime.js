// Settings that staff edit in the dashboard (email, WhatsApp, AI, chat keys). A value saved in the
// dashboard wins; otherwise the .env value is used. Secrets are encrypted with DATA_KEY at rest and are
// never sent back to the browser: the dashboard only learns whether one is set.
import { config } from '../config.js';
import { getSetting, setSetting } from '../db.js';
import { decrypt, encrypt } from '../lib/util.js';

const env = config.env;

// field: [env name | null, default, secret?]
export const GROUPS = {
  email: {
    host: ['SMTP_HOST', ''], port: ['SMTP_PORT', '587'], user: ['SMTP_USER', ''], pass: ['SMTP_PASS', '', true],
    from: ['MAIL_FROM', 'Pawil Ventures <info@pawilventures.com>'], replyTo: ['MAIL_REPLY_TO', ''],
    alertEmails: ['ALERT_EMAILS', 'info@pawilventures.com'],
    perMinute: [null, '60'], dailyCap: [null, '2000'],
  },
  whatsapp: {
    token: ['WHATSAPP_TOKEN', '', true], phoneId: ['WHATSAPP_PHONE_ID', ''], alertTo: ['WHATSAPP_ALERT_TO', ''],
    verifyToken: ['WHATSAPP_VERIFY_TOKEN', ''], appSecret: ['WHATSAPP_APP_SECRET', '', true],
    templateAlert: ['WHATSAPP_TEMPLATE_ALERT', ''], templateReminder: ['WHATSAPP_TEMPLATE_REMINDER', ''],
    templateReview: ['WHATSAPP_TEMPLATE_REVIEW', ''],
  },
  ai: {
    provider: ['AI_PROVIDER', 'anthropic'], apiKey: ['AI_API_KEY', '', true], model: ['AI_MODEL', 'claude-sonnet-5-5'],
    baseUrl: ['AI_BASE_URL', ''], openaiKey: ['OPENAI_API_KEY', '', true], openaiModel: ['OPENAI_MODEL', 'gpt-4o-mini'],
    geminiKey: ['GEMINI_API_KEY', '', true], geminiModel: ['GEMINI_MODEL', 'gemini-2.5-flash'], brandVoice: [null, 'Friendly, professional and clear. Plain English for Kenyan homeowners and businesses. No hype, no invented claims, no invented prices.'],
  },
  integrations: {
    turnstileSecret: ['TURNSTILE_SECRET', '', true],
    recaptchaSecret: ['RECAPTCHA_SECRET', '', true], recaptchaMinScore: [null, '0.5'],
  },
  // Website Metrics. The Google service account key is the whole JSON file, pasted in.
  metrics: {
    ga4PropertyId: ['GA4_PROPERTY_ID', ''], gscSiteUrl: ['GSC_SITE_URL', ''], googleServiceAccount: [null, '', true],
    clarityToken: ['CLARITY_API_TOKEN', '', true], bingApiKey: ['BING_WEBMASTER_API_KEY', '', true], bingSiteUrl: ['BING_SITE_URL', ''],
  },
};

let cache = new Map();
const TTL = 15000;

const unlock = (value) => {
  if (typeof value !== 'string' || !value.startsWith('enc:')) return value;
  try { return decrypt(Buffer.from(value.slice(4), 'base64')).toString('utf8'); } catch { return ''; }
};
const lock = (value) => `enc:${encrypt(Buffer.from(String(value), 'utf8')).toString('base64')}`;

/** Merged settings for one group, with secrets decrypted. For server-side use only. */
export async function getGroup(name) {
  const hit = cache.get(name);
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  const stored = (await getSetting(`rt:${name}`, {})) || {};
  const value = {};
  for (const [field, [envName, fallback]] of Object.entries(GROUPS[name])) {
    const own = stored[field];
    value[field] = own !== undefined && own !== '' ? unlock(own) : (envName && env[envName]) || fallback;
  }
  cache.set(name, { at: Date.now(), value });
  return value;
}

/** What the dashboard may see: plain values, and `<secret>Set` flags instead of secrets. */
export async function viewGroup(name) {
  const value = await getGroup(name);
  const view = {};
  for (const [field, [, , secret]] of Object.entries(GROUPS[name])) {
    if (secret) view[`${field}Set`] = Boolean(value[field]);
    else view[field] = value[field];
  }
  return view;
}

/** A blank secret keeps the stored one. Send `clear:<field>` in `clear` to remove it. */
export async function saveGroup(name, input = {}, clear = []) {
  const stored = { ...((await getSetting(`rt:${name}`, {})) || {}) };
  for (const [field, [, , secret]] of Object.entries(GROUPS[name])) {
    if (secret) {
      if (clear.includes(field)) delete stored[field];
      else if (typeof input[field] === 'string' && input[field].trim()) stored[field] = lock(input[field].trim());
    } else if (input[field] !== undefined) {
      stored[field] = String(input[field]).trim().slice(0, 1000);
    }
  }
  await setSetting(`rt:${name}`, stored);
  cache.delete(name);
}

export const clearRuntimeCache = () => { cache = new Map(); };

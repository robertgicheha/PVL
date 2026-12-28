// WhatsApp Cloud API: send, and read what Meta posts to our webhook.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { config } from '../config.js';
import { NotConfigured } from './mailer.js';
import { getGroup } from './runtime.js';

const base = () => config.env.WHATSAPP_API_BASE || 'https://graph.facebook.com/v21.0';

export async function whatsappConfigured() {
  const cfg = await getGroup('whatsapp');
  return Boolean(cfg.token && cfg.phoneId);
}

async function post(payload) {
  const cfg = await getGroup('whatsapp');
  if (!cfg.token || !cfg.phoneId) throw new NotConfigured('WhatsApp Cloud API is not configured');
  const res = await fetch(`${base()}/${cfg.phoneId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', ...payload }),
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`WhatsApp ${res.status}: ${text.slice(0, 300)}`);
  try { return JSON.parse(text).messages?.[0]?.id || null; } catch { return null; }
}

/** Free-form text. WhatsApp only delivers it inside 24 hours of the customer's last message. */
export const sendWhatsAppText = (to, body) => post({ to, type: 'text', text: { body: body.slice(0, 4000) } });

/** An approved template. `params` fill {{1}}, {{2}}… in the body; `buttonParams` fill a URL button's variables. */
export const sendWhatsAppTemplate = (to, name, language = 'en', params = [], buttonParams = []) => {
  const text = (value) => ({ type: 'text', text: String(value).replace(/\s*\n\s*/g, ' | ').slice(0, 1000) });
  const components = [];
  if (params.length) components.push({ type: 'body', parameters: params.map(text) });
  if (buttonParams.length) {
    buttonParams.forEach((value, index) => components.push({
      type: 'button', sub_type: 'url', index: String(index), parameters: [text(value)],
    }));
  }
  return post({ to, type: 'template', template: { name, language: { code: language }, components } });
};

/** Meta signs each webhook body with the app secret. Without a secret set, signatures are not checked. */
export async function validSignature(rawBody, header) {
  const { appSecret } = await getGroup('whatsapp');
  if (!appSecret) return !config.production;
  const expected = Buffer.from(`sha256=${createHmac('sha256', appSecret).update(rawBody).digest('hex')}`);
  const given = Buffer.from(String(header || ''));
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Flattens Meta's nested webhook payload into inbound messages and delivery statuses. */
export function parseWebhook(body) {
  const messages = [];
  const statuses = [];
  for (const entry of body?.entry || []) {
    for (const change of entry.changes || []) {
      const value = change.value || {};
      const names = Object.fromEntries((value.contacts || []).map((c) => [c.wa_id, c.profile?.name]));
      for (const m of value.messages || []) {
        const text = m.text?.body || m.button?.text || m.interactive?.button_reply?.title
          || m.interactive?.list_reply?.title || m.caption || `[${m.type || 'message'}]`;
        messages.push({ from: m.from, id: m.id, text: String(text).slice(0, 4000), name: names[m.from] || null });
      }
      for (const s of value.statuses || []) statuses.push({ id: s.id, status: s.status, error: s.errors?.[0]?.title });
    }
  }
  return { messages, statuses };
}

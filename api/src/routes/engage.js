// Public, unauthenticated endpoints for marketing: email open/click tracking, one-click unsubscribe,
// the WhatsApp Cloud API webhook and the website chat widget.
import { Router } from 'express';
import { getSetting, one, query } from '../db.js';
import { limiter } from '../middleware.js';
import { clip, HttpError } from '../lib/util.js';
import { validClickSignature } from '../services/campaigns.js';
import { logActivity, unsubscribeContact } from '../services/crm.js';
import { handleWhatsAppInbound, handleWhatsAppStatus, startWebChat, webChatPoll, webChatSend } from '../services/conversations.js';
import { verifyTurnstile } from '../services/integrations.js';
import { alertTeam } from '../services/notify.js';
import { getGroup } from '../services/runtime.js';
import { parseWebhook, validSignature } from '../services/whatsapp.js';

const router = Router();
const trackLimit = limiter(600, 10);
const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

/* ---------- Email tracking ---------- */

router.get('/t/o/:token.gif', trackLimit, async (req, res) => {
  const recipient = await one('SELECT id, campaign_id, contact_id, open_count FROM campaign_recipients WHERE token = ?', [clip(req.params.token, 40)]);
  if (recipient) {
    await query('UPDATE campaign_recipients SET open_count = open_count + 1, opened_at = COALESCE(opened_at, UTC_TIMESTAMP()) WHERE id = ?', [recipient.id]);
    if (!recipient.open_count) await logActivity(recipient.contact_id, 'email_opened', `Opened campaign ${recipient.campaign_id}`);
  }
  res.set({ 'Content-Type': 'image/gif', 'Cache-Control': 'no-store, max-age=0' }).send(GIF);
});

// Only addresses we signed when building the email are followed, so this cannot be used as an open redirect.
router.get('/t/c/:token', trackLimit, async (req, res) => {
  const url = String(req.query.u || '');
  if (!validClickSignature(url, req.query.s)) return res.redirect(302, '/');
  const recipient = await one('SELECT id, contact_id, campaign_id, click_count FROM campaign_recipients WHERE token = ?', [clip(req.params.token, 40)]);
  if (recipient) {
    await query(`UPDATE campaign_recipients SET click_count = click_count + 1, clicked_at = COALESCE(clicked_at, UTC_TIMESTAMP()),
      open_count = open_count + IF(open_count = 0, 1, 0), opened_at = COALESCE(opened_at, UTC_TIMESTAMP()) WHERE id = ?`, [recipient.id]);
    if (!recipient.click_count) await logActivity(recipient.contact_id, 'email_clicked', `Clicked a link in campaign ${recipient.campaign_id}`);
  }
  res.redirect(302, url);
});

// RFC 8058 one-click unsubscribe, sent by mail clients that show an "Unsubscribe" button.
router.post('/t/u/:token', limiter(30, 10), async (req, res) => {
  const contact = await one('SELECT id FROM contacts WHERE token = ?', [clip(req.params.token, 40)]);
  if (contact) await unsubscribeContact(contact.id, 'Unsubscribed with the mail client button');
  res.json({ ok: true });
});

/* ---------- WhatsApp Cloud API webhook ---------- */

router.get('/webhooks/whatsapp', async (req, res) => {
  const { verifyToken } = await getGroup('whatsapp');
  if (verifyToken && req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === verifyToken) {
    return res.type('text/plain').send(String(req.query['hub.challenge'] || ''));
  }
  res.status(403).json({ error: 'Forbidden' });
});

router.post('/webhooks/whatsapp', limiter(600, 1), async (req, res) => {
  if (!(await validSignature(req.rawBody || Buffer.from(''), req.get('x-hub-signature-256')))) {
    throw new HttpError(403, 'Bad signature');
  }
  const { messages, statuses } = parseWebhook(req.body);
  for (const m of messages) {
    const fresh = await handleWhatsAppInbound(m);
    if (fresh) await alertTeam(`New WhatsApp message from ${m.name || `+${m.from}`}`, `${m.text}\n\nReply in the dashboard: Conversations`);
  }
  for (const s of statuses) await handleWhatsAppStatus(s);
  res.json({ ok: true }); // always 200 quickly so Meta does not retry
});

/* ---------- Website chat ---------- */

const chatLimit = limiter(12, 10);
const chatOn = async () => {
  const site = await getSetting('site', {});
  if (site.chatProvider !== 'builtin') throw new HttpError(404, 'Chat is not available');
};

router.post('/chat/start', chatLimit, async (req, res) => {
  await chatOn();
  if (req.body.website) return res.json({ visitor: 'x'.repeat(32), messages: [] }); // honeypot
  await verifyTurnstile(req.body.turnstile, req.ip);
  const message = clip(req.body.message, 1000);
  if (message.length < 2) throw new HttpError(400, 'Type a message first');
  const { visitor } = await startWebChat({ name: clip(req.body.name, 80), email: req.body.email, message });
  await alertTeam(`New website chat${req.body.name ? ` from ${clip(req.body.name, 80)}` : ''}`, `${message}\n\nReply in the dashboard: Conversations`);
  res.status(201).json({ visitor });
});

router.post('/chat/send', limiter(60, 10), async (req, res) => {
  await chatOn();
  const message = clip(req.body.message, 1000);
  if (!message) throw new HttpError(400, 'Type a message first');
  const conversation = await webChatSend(req.body.visitor, message);
  // Alert the team again only if nobody has looked at the thread yet.
  if (conversation.unread === 0) await alertTeam('New website chat message', `${message}\n\nReply in the dashboard: Conversations`);
  res.status(201).json({ ok: true });
});

router.get('/chat/poll', limiter(900, 10), async (req, res) => {
  await chatOn();
  res.json(await webChatPoll(String(req.query.visitor || ''), req.query.after));
});

export default router;

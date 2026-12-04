// Shared inbox: WhatsApp messages (via the Cloud API webhook) and the website chat widget.
import { insert, one, query, update } from '../db.js';
import { clip, HttpError, isEmail, sqlDate, token } from '../lib/util.js';
import { logActivity, upsertContact } from './crm.js';
import { sendWhatsAppText } from './whatsapp.js';

const preview = (text) => clip(String(text).replace(/\s+/g, ' '), 160);

async function conversationFor(channel, externalId, { contactId = null, name = null } = {}) {
  let row = await one('SELECT * FROM conversations WHERE channel = ? AND external_id = ?', [channel, externalId]);
  if (!row) {
    const id = await insert('conversations', { channel, external_id: externalId, contact_id: contactId, name: clip(name, 120) || null });
    row = await one('SELECT * FROM conversations WHERE id = ?', [id]);
  } else {
    const patch = {};
    if (contactId && !row.contact_id) patch.contact_id = contactId;
    if (name && !row.name) patch.name = clip(name, 120);
    if (Object.keys(patch).length) await update('conversations', row.id, patch);
    row = { ...row, ...patch };
  }
  return row;
}

async function addMessage(conversation, { direction, body, userId = null, status, waId = null, error = null }) {
  const now = sqlDate();
  const id = await insert('messages', {
    conversation_id: conversation.id, direction, body: clip(body, 4000), sender_user_id: userId,
    status: status || (direction === 'in' ? 'received' : 'sent'), wa_id: waId, error: error && clip(error, 300),
  });
  await query(`UPDATE conversations SET last_message_at = ?, preview = ?, status = 'open',
    unread = IF(? = 'in', unread + 1, unread), last_inbound_at = IF(? = 'in', ?, last_inbound_at) WHERE id = ?`,
  [now, preview(body), direction, direction, now, conversation.id]);
  return id;
}

/** A message from a WhatsApp customer. Returns true if it started or reopened an unread thread. */
export async function handleWhatsAppInbound({ from, id, text, name }) {
  if (id && await one('SELECT id FROM messages WHERE wa_id = ?', [id])) return false; // Meta retries webhooks
  const found = await upsertContact({ name, phone: from, source: 'WhatsApp', tags: ['whatsapp'] });
  const conversation = await conversationFor('whatsapp', from, { contactId: found?.contact.id, name });
  const wasQuiet = conversation.unread === 0;
  await addMessage(conversation, { direction: 'in', body: text, waId: id });
  if (found) await logActivity(found.contact.id, 'whatsapp_in', 'WhatsApp message received');
  return wasQuiet;
}

export async function handleWhatsAppStatus({ id, status, error }) {
  const map = { sent: 'sent', delivered: 'delivered', read: 'read', failed: 'failed' };
  if (!map[status]) return;
  await query('UPDATE messages SET status = ?, error = ? WHERE wa_id = ?', [map[status], error ? clip(error, 300) : null, id]);
}

/** Records a message we sent (campaign, automation or reply) so it shows in the inbox. */
export async function recordOutbound({ phone, contactId, name, body, waId, userId = null }) {
  const conversation = await conversationFor('whatsapp', phone, { contactId, name });
  return addMessage(conversation, { direction: 'out', body, userId, waId });
}

/** Staff reply from the dashboard. */
export async function reply(conversationId, userId, body) {
  const text = clip(body, 4000);
  if (!text) throw new HttpError(400, 'Write a message first');
  const conversation = await one('SELECT * FROM conversations WHERE id = ?', [conversationId]);
  if (!conversation) throw new HttpError(404, 'Conversation not found');
  let waId = null;
  if (conversation.channel === 'whatsapp') {
    const open = conversation.last_inbound_at && Date.now() - new Date(conversation.last_inbound_at).getTime() < 24 * 3600000;
    if (!open) throw new HttpError(400, 'More than 24 hours since the customer last wrote, so WhatsApp only accepts an approved template. Send one from a WhatsApp campaign or automation.');
    waId = await sendWhatsAppText(conversation.external_id, text);
  }
  const id = await addMessage(conversation, { direction: 'out', body: text, userId, waId });
  await query('UPDATE conversations SET unread = 0 WHERE id = ?', [conversation.id]);
  return id;
}

/* ---- Website chat (visitor side) ---- */

export async function startWebChat({ name, email, message }) {
  const mail = clip(email, 190).toLowerCase();
  if (mail && !isEmail(mail)) throw new HttpError(400, 'Enter a valid email address');
  const visitor = token(16);
  const found = mail ? await upsertContact({ name, email: mail, source: 'Website chat', tags: ['chat'] }) : null;
  const conversation = await conversationFor('web', visitor, { contactId: found?.contact.id, name: name || 'Website visitor' });
  await addMessage(conversation, { direction: 'in', body: message });
  if (found) await logActivity(found.contact.id, 'chat', 'Started a website chat');
  return { visitor, conversation };
}

export async function webChatSend(visitor, message) {
  const conversation = await one("SELECT * FROM conversations WHERE channel = 'web' AND external_id = ?", [clip(visitor, 40)]);
  if (!conversation) throw new HttpError(404, 'Chat not found');
  await addMessage(conversation, { direction: 'in', body: message });
  return conversation;
}

export async function webChatPoll(visitor, after = 0) {
  const conversation = await one("SELECT id FROM conversations WHERE channel = 'web' AND external_id = ?", [clip(visitor, 40)]);
  if (!conversation) throw new HttpError(404, 'Chat not found');
  return query('SELECT id, direction, body, created_at FROM messages WHERE conversation_id = ? AND id > ? ORDER BY id LIMIT 100',
    [conversation.id, Number(after) || 0]);
}

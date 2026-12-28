// Every message is written to the `notifications` table before sending, so a
// provider outage never loses an alert: the scheduler retries with back-off.
import { config } from '../config.js';
import { insert, query } from '../db.js';
import { clip, sqlDate } from '../lib/util.js';
import { emailConfigured, NotConfigured, sendMail } from './mailer.js';
import { getGroup } from './runtime.js';
import { sendWhatsAppTemplate, sendWhatsAppText, whatsappConfigured } from './whatsapp.js';

const MAX_ATTEMPTS = 6;

export const channels = async () => ({ email: await emailConfigured(), whatsapp: await whatsappConfigured() });

const escapeHtml = (value) => String(value || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const plainText = (html) => String(html || '').replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/\s+/g, ' ').trim();

const senders = {
  async email({ recipient, subject, body, template }) {
    if (template === 'review') await sendMail({ to: recipient, subject, text: plainText(body), html: body });
    else await sendMail({ to: recipient, subject, text: body });
  },

  async whatsapp({ recipient, body, subject, template }) {
    const cfg = await getGroup('whatsapp');
    const name = template && cfg[`template${template[0].toUpperCase()}${template.slice(1)}`];
    // Outside a 24-hour customer window WhatsApp only accepts approved templates.
    if (name && template === 'review') await sendWhatsAppTemplate(recipient, name, 'en', [subject], [body]);
    else if (name) await sendWhatsAppTemplate(recipient, name, 'en', [body]);
    else await sendWhatsAppText(recipient, template === 'review' ? `${subject}\n${body}` : body);
  },
};

async function deliver(id) {
  // Claim the row first so the request handler and scheduler never double-send.
  const claim = await query(
    "UPDATE notifications SET status = 'sending' WHERE id = ? AND status = 'queued'", [id]);
  if (!claim.affectedRows) return;
  const [row] = await query('SELECT * FROM notifications WHERE id = ?', [id]);
  try {
    await senders[row.channel](row);
    await query("UPDATE notifications SET status = 'sent', sent_at = UTC_TIMESTAMP(), error = NULL WHERE id = ?", [id]);
  } catch (error) {
    const attempts = row.attempts + 1;
    const status = error instanceof NotConfigured ? 'skipped' : attempts >= MAX_ATTEMPTS ? 'failed' : 'queued';
    await query('UPDATE notifications SET status = ?, attempts = ?, error = ?, send_after = ? WHERE id = ?',
      [status, attempts, String(error.message).slice(0, 500),
        sqlDate(new Date(Date.now() + 2 ** attempts * 60000)), id]);
  }
}

export async function notify({ channel, recipient, subject = '', body, template = null, leadId = null }) {
  if (!recipient) return;
  const id = await insert('notifications', {
    channel, recipient, subject, body, template, lead_id: leadId, send_after: sqlDate(),
  });
  deliver(id).catch((error) => console.error('notify', error.message));
}

/** Instant alert to the Pawil team on both email and WhatsApp. */
export async function alertTeam(subject, body, leadId = null) {
  const cfg = await getGroup('email');
  const wa = await getGroup('whatsapp');
  const emails = (cfg.alertEmails || '').split(',').map((s) => s.trim()).filter(Boolean);
  const phones = (wa.alertTo || '').split(',').map((s) => s.trim()).filter(Boolean);
  await Promise.all([
    ...emails.map((recipient) => notify({ channel: 'email', recipient, subject, body, leadId })),
    ...(phones.length ? phones : ['not-set']).map((recipient) => notify({
      channel: 'whatsapp', recipient, subject, body: `${subject}\n${body}`, template: 'alert', leadId,
    })),
  ]);
}

/** Preview of a drafted blog post sent to the admins with a signed link to edit and publish it. */
export async function alertReview({ title, excerpt, image, imageAlt, when, link }) {
  const cfg = await getGroup('email');
  const wa = await getGroup('whatsapp');
  const emails = (cfg.alertEmails || '').split(',').map((s) => s.trim()).filter(Boolean);
  const phones = (wa.alertTo || '').split(',').map((s) => s.trim()).filter(Boolean);
  const absoluteImage = image && /^https?:\/\//i.test(image)
    ? image : image ? `${config.siteUrl}${image.startsWith('/') ? '' : '/'}${image}` : '';
  const subject = clip(`Blog post ready for review: ${title}`, 250);
  const preview = '<!doctype html><html><body style="margin:0;padding:24px;background:#f4f6f8;font-family:Arial,sans-serif;color:#14213d">'
    + '<div style="max-width:600px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden">'
    + (absoluteImage ? `<img src="${escapeHtml(absoluteImage)}" alt="${escapeHtml(imageAlt || title)}" style="width:100%;height:auto;display:block">` : '')
    + '<div style="padding:24px">'
    + '<p style="margin:0 0 8px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#6b7280">Pawil Ventures · Blog preview for review</p>'
    + `<h1 style="margin:0 0 12px;font-size:24px;line-height:1.3">${escapeHtml(title)}</h1>`
    + (excerpt ? `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#374151">${escapeHtml(excerpt)}</p>` : '')
    + (when ? `<p style="margin:0 0 20px;font-size:13px;color:#6b7280">Planned publishing time: ${escapeHtml(when)} (EAT)</p>` : '')
    + '<p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#374151">This draft is not on the website yet. Open the dashboard to amend it and click <strong>Save and publish</strong> when you are happy with it.</p>'
    + `<a href="${escapeHtml(link)}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#14213d;color:#fff;text-decoration:none;font-weight:bold">Review and publish</a>`
    + `<p style="margin:20px 0 0;font-size:12px;color:#6b7280;word-break:break-all">If the button does not work, open ${escapeHtml(link)}</p>`
    + '</div></div></body></html>';
  await Promise.all([
    ...emails.map((recipient) => notify({ channel: 'email', recipient, subject, body: preview, template: 'review' })),
    ...(phones.length ? phones : ['not-set']).map((recipient) => notify({
      channel: 'whatsapp', recipient, subject, body: link, template: 'review',
    })),
  ]);
}

export async function retryQueued() {
  // Rows stuck in "sending" (process died mid-send) go back to the queue.
  await query("UPDATE notifications SET status = 'queued' WHERE status = 'sending' AND send_after < UTC_TIMESTAMP() - INTERVAL 10 MINUTE");
  const rows = await query(
    "SELECT id FROM notifications WHERE status = 'queued' AND send_after <= UTC_TIMESTAMP() ORDER BY id LIMIT 20");
  for (const row of rows) await deliver(row.id);
}

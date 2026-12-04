// Every message is written to the `notifications` table before sending, so a
// provider outage never loses an alert: the scheduler retries with back-off.
import { insert, query } from '../db.js';
import { sqlDate } from '../lib/util.js';
import { emailConfigured, NotConfigured, sendMail } from './mailer.js';
import { getGroup } from './runtime.js';
import { sendWhatsAppTemplate, sendWhatsAppText, whatsappConfigured } from './whatsapp.js';

const MAX_ATTEMPTS = 6;

export const channels = async () => ({ email: await emailConfigured(), whatsapp: await whatsappConfigured() });

const senders = {
  async email({ recipient, subject, body }) {
    await sendMail({ to: recipient, subject, text: body });
  },

  async whatsapp({ recipient, body, template }) {
    const cfg = await getGroup('whatsapp');
    const name = template && cfg[`template${template[0].toUpperCase()}${template.slice(1)}`];
    // Outside a 24-hour customer window WhatsApp only accepts approved templates.
    if (name) await sendWhatsAppTemplate(recipient, name, 'en', [body]);
    else await sendWhatsAppText(recipient, body);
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

export async function retryQueued() {
  // Rows stuck in "sending" (process died mid-send) go back to the queue.
  await query("UPDATE notifications SET status = 'queued' WHERE status = 'sending' AND send_after < UTC_TIMESTAMP() - INTERVAL 10 MINUTE");
  const rows = await query(
    "SELECT id FROM notifications WHERE status = 'queued' AND send_after <= UTC_TIMESTAMP() ORDER BY id LIMIT 20");
  for (const row of rows) await deliver(row.id);
}

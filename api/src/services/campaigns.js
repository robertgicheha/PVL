// Builds the branded email, tracks opens and clicks, and sends campaigns a batch per minute.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { config } from '../config.js';
import { one, query, update } from '../db.js';
import { HttpError, sqlDate } from '../lib/util.js';
import { audienceWhere, logActivity } from './crm.js';
import { recordOutbound } from './conversations.js';
import { NotConfigured, sendMail } from './mailer.js';
import { getGroup } from './runtime.js';
import { sendWhatsAppTemplate, sendWhatsAppText } from './whatsapp.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const absolute = (url) => (/^https?:\/\//i.test(url) ? url : `${config.siteUrl}${url.startsWith('/') ? '' : '/'}${url}`);
const sign = (url) => createHmac('sha256', config.jwtSecret).update(`click:${url}`).digest('hex').slice(0, 24);

export function validClickSignature(url, signature) {
  const expected = Buffer.from(sign(url));
  const given = Buffer.from(String(signature || ''));
  return given.length === expected.length && timingSafeEqual(given, expected) && /^https?:\/\//i.test(url);
}

/** {{first_name}} {{name}} {{email}} {{phone}} {{company}} */
export function mergeTags(text, contact, asHtml = false) {
  const fix = asHtml ? esc : String;
  const first = (contact.name || '').split(/\s+/)[0] || 'there';
  const values = {
    first_name: first, name: contact.name || first, email: contact.email || '', phone: contact.phone ? `+${contact.phone}` : '', company: contact.company || '',
  };
  return String(text || '').replace(/{{\s*(\w+)\s*}}/g, (m, key) => (key in values ? fix(values[key]) : m));
}

const stripTags = (html) => html.replace(/<(br|\/p|\/h\d|\/li|\/tr)\s*\/?>/gi, '\n').replace(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/gi, '$2 ($1)')
  .replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim();

/** Wraps the campaign content in the branded layout and tracks links. `recipient` may be null for previews. */
export function renderEmail(content, contact, recipient = null) {
  const track = (url) => (recipient && /^https?:\/\//i.test(url)
    ? `${config.siteUrl}/api/t/c/${recipient.token}?u=${encodeURIComponent(url)}&s=${sign(url)}` : url);
  const unsubscribe = `${config.siteUrl}/newsletter/unsubscribe?token=${contact.token}`;
  let body = mergeTags(content.body, contact, true)
    .replace(/(src|href)="(\/[^"]*)"/g, (m, attr, value) => `${attr}="${absolute(value)}"`)
    .replace(/href="(https?:\/\/[^"]+)"/g, (m, url) => `href="${track(url.replace(/&amp;/g, '&'))}"`);
  body = body.replace(/<p>/g, '<p style="margin:0 0 16px;line-height:1.6">')
    .replace(/<h2>/g, '<h2 style="margin:24px 0 12px;font-size:20px;color:#14171c">')
    .replace(/<h3>/g, '<h3 style="margin:20px 0 10px;font-size:17px;color:#14171c">')
    .replace(/<a /g, '<a style="color:#0b72b3" ');
  const button = content.cta_label && content.cta_url
    ? `<p style="margin:24px 0"><a href="${esc(track(absolute(content.cta_url)))}" style="background:#0b72b3;color:#fff;text-decoration:none;padding:13px 24px;border-radius:4px;font-weight:700;display:inline-block">${esc(mergeTags(content.cta_label, contact))}</a></p>`
    : '';
  const hero = content.header_image
    ? `<tr><td><img src="${esc(absolute(content.header_image))}" alt="" width="600" style="display:block;width:100%;max-width:600px;height:auto"></td></tr>` : '';
  const pixel = recipient ? `<img src="${config.siteUrl}/api/t/o/${recipient.token}.gif" width="1" height="1" alt="" style="display:block;border:0">` : '';
  const pre = content.preheader ? `<div style="display:none;max-height:0;overflow:hidden;color:#fff">${esc(mergeTags(content.preheader, contact))}</div>` : '';
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#f4f6fa;font-family:Arial,Helvetica,sans-serif;color:#4a5568;font-size:15px">${pre}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fa"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#fff;border-radius:6px;overflow:hidden">
<tr><td style="background:#0b72b3;color:#fff;padding:18px 28px;font-size:20px;font-weight:700">Pawil Ventures</td></tr>
${hero}
<tr><td style="padding:28px">${body}${button}</td></tr>
<tr><td style="padding:20px 28px;background:#f4f6fa;font-size:12px;color:#6b7280">Pawil Ventures Limited, Janla Building, Namanga Road, Kitengela.<br>
You receive this because you subscribed to our updates. <a href="${esc(unsubscribe)}" style="color:#0b72b3">Unsubscribe</a>.</td></tr>
</table></td></tr></table>${pixel}</body></html>`;
  const text = `${stripTags(mergeTags(content.body, contact))}${content.cta_label && content.cta_url ? `\n\n${content.cta_label}: ${absolute(content.cta_url)}` : ''}\n\n--\nPawil Ventures Limited\nUnsubscribe: ${unsubscribe}`;
  return { html, text, subject: mergeTags(content.subject, contact), unsubscribe };
}

export async function sendEmailTo(content, contact, recipient = null) {
  const mail = renderEmail(content, contact, recipient);
  await sendMail({
    to: contact.name ? `"${contact.name.replace(/"/g, '')}" <${contact.email}>` : contact.email,
    subject: mail.subject, html: mail.html, text: mail.text,
    headers: {
      'List-Unsubscribe': `<${config.siteUrl}/api/t/u/${contact.token}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  });
}

export async function audienceCount(audience, channel) {
  const { where, params } = audienceWhere(audience, channel);
  return (await one(`SELECT COUNT(*) AS total FROM contacts c WHERE ${where}`, params)).total;
}

/** Freezes the audience into recipient rows and starts sending. */
export async function startCampaign(id) {
  const campaign = await one('SELECT * FROM campaigns WHERE id = ?', [id]);
  if (!campaign) throw new HttpError(404, 'Campaign not found');
  if (!['draft', 'scheduled', 'paused'].includes(campaign.status)) throw new HttpError(400, 'This campaign has already been sent');
  if (campaign.channel === 'email' && (!campaign.subject || !campaign.body)) throw new HttpError(400, 'Add a subject and content first');
  if (campaign.channel === 'whatsapp' && !campaign.wa_text && !campaign.wa_template) throw new HttpError(400, 'Add the message or a template name first');
  const { where, params } = audienceWhere(campaign.audience || {}, campaign.channel);
  await query(
    `INSERT IGNORE INTO campaign_recipients (campaign_id, contact_id, token)
     SELECT ?, c.id, LOWER(HEX(RANDOM_BYTES(16))) FROM contacts c WHERE ${where}`, [id, ...params]);
  const { total } = await one('SELECT COUNT(*) AS total FROM campaign_recipients WHERE campaign_id = ?', [id]);
  if (!total) throw new HttpError(400, 'No eligible people in this audience. Email goes only to subscribed contacts; WhatsApp only to contacts with WhatsApp consent.');
  await query("UPDATE campaigns SET status = 'sending', started_at = COALESCE(started_at, UTC_TIMESTAMP()), finished_at = NULL WHERE id = ?", [id]);
  return total;
}

async function sendOne(campaign, row) {
  const contact = await one('SELECT * FROM contacts WHERE id = ?', [row.contact_id]);
  if (campaign.channel === 'email') {
    if (!contact?.email || contact.email_status !== 'subscribed') return 'skipped';
    await sendEmailTo(campaign, contact, row);
    await logActivity(contact.id, 'email_sent', `Email campaign: ${campaign.name}`);
    return 'sent';
  }
  if (!contact?.phone || !contact.wa_opt_in) return 'skipped';
  let waId;
  let body;
  if (campaign.wa_template) {
    const params = String(campaign.wa_text || '').split('\n').map((l) => mergeTags(l.trim(), contact)).filter(Boolean);
    waId = await sendWhatsAppTemplate(contact.phone, campaign.wa_template, campaign.wa_language || 'en', params);
    body = `[Template ${campaign.wa_template}] ${params.join(' | ')}`;
  } else {
    body = mergeTags(campaign.wa_text, contact);
    waId = await sendWhatsAppText(contact.phone, body);
  }
  await recordOutbound({ phone: contact.phone, contactId: contact.id, name: contact.name, body, waId });
  await logActivity(contact.id, 'whatsapp_sent', `WhatsApp campaign: ${campaign.name}`);
  return 'sent';
}

/** Called every minute: starts due scheduled campaigns, then sends the next batch of each running one. */
export async function runCampaigns() {
  const due = await query("SELECT id FROM campaigns WHERE status = 'scheduled' AND scheduled_at <= UTC_TIMESTAMP()");
  for (const { id } of due) {
    try { await startCampaign(id); } catch (error) {
      await query("UPDATE campaigns SET status = 'failed' WHERE id = ?", [id]);
      console.error('campaign start', error.message);
    }
  }
  const email = await getGroup('email');
  for (const campaign of await query("SELECT * FROM campaigns WHERE status = 'sending'")) {
    let budget = campaign.channel === 'email' ? Number(email.perMinute) || 60 : 30;
    if (campaign.channel === 'email') {
      const { today } = await one(`SELECT COUNT(*) AS today FROM campaign_recipients r JOIN campaigns c ON c.id = r.campaign_id
        WHERE c.channel = 'email' AND r.status = 'sent' AND r.sent_at >= UTC_DATE()`);
      budget = Math.min(budget, Math.max(0, (Number(email.dailyCap) || 2000) - today));
    }
    const rows = await query("SELECT * FROM campaign_recipients WHERE campaign_id = ? AND status = 'pending' ORDER BY id LIMIT ?", [campaign.id, budget]);
    for (const row of rows) {
      try {
        const result = await sendOne(campaign, row);
        await update('campaign_recipients', row.id, { status: result, sent_at: result === 'sent' ? sqlDate() : null });
      } catch (error) {
        if (error instanceof NotConfigured) {
          await query("UPDATE campaigns SET status = 'paused' WHERE id = ?", [campaign.id]);
          console.error('campaign paused:', error.message);
          break;
        }
        await update('campaign_recipients', row.id, { status: 'failed', error: String(error.message).slice(0, 300) });
      }
    }
    const { remaining } = await one("SELECT COUNT(*) AS remaining FROM campaign_recipients WHERE campaign_id = ? AND status = 'pending'", [campaign.id]);
    if (!remaining) await query("UPDATE campaigns SET status = 'sent', finished_at = UTC_TIMESTAMP() WHERE id = ? AND status = 'sending'", [campaign.id]);
  }
}

export async function campaignStats(id) {
  const stats = await one(`SELECT COUNT(*) AS total, SUM(status = 'sent') AS sent, SUM(status = 'failed') AS failed,
    SUM(status = 'skipped') AS skipped, SUM(status = 'pending') AS pending,
    SUM(open_count > 0) AS opened, SUM(click_count > 0) AS clicked FROM campaign_recipients WHERE campaign_id = ?`, [id]);
  return Object.fromEntries(Object.entries(stats).map(([k, v]) => [k, Number(v) || 0]));
}


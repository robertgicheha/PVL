// Dashboard API for the CRM and marketing module: contacts, lists, campaigns, automations,
// conversations and the AI writing assistant.
import { Router } from 'express';
import { insert, one, query, update, isSqlite } from '../db.js';
import { limiter, requireRole } from '../middleware.js';
import { cleanHtml, clip, HttpError, isEmail, normalisePhone, sqlDate, token } from '../lib/util.js';
import { aiConfigured, generate } from '../services/ai.js';
import { STEP_TYPES, TRIGGERS, cleanSteps } from '../services/automations.js';
import { audienceCount, campaignStats, renderEmail, sendEmailTo, startCampaign } from '../services/campaigns.js';
import { addTags, addToList, cleanTag, logActivity, removeTags, upsertContact } from '../services/crm.js';
import { reply } from '../services/conversations.js';

const router = Router();
router.use(requireRole('sales', 'editor'));
const id = (req) => Number.parseInt(req.params.id, 10) || 0;
const found = (row, what = 'Item') => { if (!row) throw new HttpError(404, `${what} not found`); return row; };

/* ---------- Overview ---------- */

router.get('/overview', async (req, res) => {
  const [counts, campaigns, conversations] = await Promise.all([
    one(`SELECT COUNT(*) AS contacts, SUM(email_status = 'subscribed') AS subscribed, SUM(email_status = 'unsubscribed') AS unsubscribed,
      SUM(wa_opt_in = 1) AS whatsapp, SUM(created_at >= UTC_TIMESTAMP() - INTERVAL 30 DAY) AS new30 FROM contacts`),
    query("SELECT id, name, channel, status, finished_at FROM campaigns ORDER BY id DESC LIMIT 5"),
    one("SELECT COUNT(*) AS open, COALESCE(SUM(unread), 0) AS unread FROM conversations WHERE status = 'open'"),
  ]);
  for (const c of campaigns) c.stats = await campaignStats(c.id);
  const automations = await one("SELECT SUM(status = 'active') AS active, COUNT(*) AS total FROM automations");
  res.json({
    counts: Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, Number(v) || 0])),
    campaigns, conversations: { open: Number(conversations.open), unread: Number(conversations.unread) },
    automations: { active: Number(automations.active) || 0, total: automations.total },
    ai: await aiConfigured(),
  });
});

/* ---------- Contacts ---------- */

router.get('/contacts', async (req, res) => {
  const where = ['1 = 1'];
  const params = [];
  if (req.query.q) {
    const like = `%${clip(req.query.q, 80)}%`;
    where.push('(c.name LIKE ? OR c.email LIKE ? OR c.phone LIKE ? OR c.company LIKE ?)');
    params.push(like, like, like, like);
  }
  if (['none', 'subscribed', 'unsubscribed', 'bounced'].includes(req.query.status)) { where.push('c.email_status = ?'); params.push(req.query.status); }
  if (req.query.tag) { where.push('JSON_CONTAINS(c.tags, JSON_QUOTE(?))'); params.push(cleanTag(req.query.tag)); }
  if (req.query.list) { where.push('c.id IN (SELECT contact_id FROM contact_lists WHERE list_id = ?)'); params.push(Number(req.query.list)); }
  const page = Math.max(1, Number(req.query.page) || 1);
  const [rows, total, tags] = await Promise.all([
    query(`SELECT c.id, c.name, c.email, c.phone, c.company, c.email_status, c.wa_opt_in, c.tags, c.source, c.last_activity_at, c.created_at
      FROM contacts c WHERE ${where.join(' AND ')} ORDER BY c.id DESC LIMIT 50 OFFSET ?`, [...params, (page - 1) * 50]),
    one(`SELECT COUNT(*) AS total FROM contacts c WHERE ${where.join(' AND ')}`, params),
    query(isSqlite ? 'SELECT DISTINCT t.value AS tag FROM contacts c, json_each(c.tags) t ORDER BY tag LIMIT 200'
      : "SELECT DISTINCT t.tag FROM contacts c, JSON_TABLE(c.tags, '$[*]' COLUMNS (tag VARCHAR(40) PATH '$')) t ORDER BY t.tag LIMIT 200"),
  ]);
  res.json({ rows, total: total.total, page, pages: Math.max(1, Math.ceil(total.total / 50)), tags: tags.map((t) => t.tag) });
});

router.get('/contacts/export.csv', async (req, res) => {
  const rows = await query(`SELECT name, email, phone, company, email_status, wa_opt_in, tags, source, created_at FROM contacts ORDER BY id`);
  const cell = (v) => {
    let text = Array.isArray(v) ? v.join(';') : String(v ?? '');
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`; // stops spreadsheet formula injection
    return `"${text.replace(/"/g, '""')}"`;
  };
  const header = ['name', 'email', 'phone', 'company', 'email_status', 'whatsapp_consent', 'tags', 'source', 'created'];
  const lines = rows.map((r) => [r.name, r.email, r.phone && `+${r.phone}`, r.company, r.email_status, r.wa_opt_in ? 'yes' : 'no', r.tags, r.source, r.created_at?.toISOString?.()].map(cell).join(','));
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="contacts.csv"' });
  res.send([header.join(','), ...lines].join('\r\n'));
});

router.get('/contacts/:id', async (req, res) => {
  const contact = found(await one('SELECT * FROM contacts WHERE id = ?', [id(req)]), 'Contact');
  const [lists, activity, leads, conversations] = await Promise.all([
    query('SELECT l.id, l.name FROM contact_lists cl JOIN lists l ON l.id = cl.list_id WHERE cl.contact_id = ?', [contact.id]),
    query('SELECT type, text, created_at FROM contact_activity WHERE contact_id = ? ORDER BY id DESC LIMIT 60', [contact.id]),
    query('SELECT id, ref, type, stage, created_at FROM leads WHERE (email IS NOT NULL AND email = ?) OR (phone IS NOT NULL AND phone = ?) ORDER BY id DESC LIMIT 20', [contact.email, contact.phone]),
    query('SELECT id, channel, preview, last_message_at FROM conversations WHERE contact_id = ? ORDER BY last_message_at DESC LIMIT 10', [contact.id]),
  ]);
  res.json({ ...contact, token: undefined, lists, activity, leads, conversations });
});

function contactFromBody(body) {
  const email = clip(body.email, 190).toLowerCase();
  const phone = body.phone ? normalisePhone(body.phone) : null;
  const fields = {};
  if (email && !isEmail(email)) fields.email = 'Enter a valid email address';
  if (body.phone && !phone) fields.phone = 'Enter a valid phone number';
  if (!email && !phone) fields.email = 'Enter an email or a phone number';
  if (Object.keys(fields).length) throw new HttpError(400, 'Please check the highlighted fields', fields);
  return { name: clip(body.name, 190) || null, email: email || null, phone, company: clip(body.company, 190) || null, notes: clip(body.notes, 4000) || null };
}

router.post('/contacts', async (req, res) => {
  const data = contactFromBody(req.body);
  if (await one('SELECT id FROM contacts WHERE (email IS NOT NULL AND email = ?) OR (phone IS NOT NULL AND phone = ?)', [data.email, data.phone])) {
    throw new HttpError(409, 'A contact with that email or phone already exists');
  }
  const contactId = await insert('contacts', {
    ...data, token: token(16), source: clip(req.body.source, 190) || 'Added in dashboard', tags: JSON.stringify([]), owner_id: req.user.id,
    // Consent must be confirmed by the person adding the contact.
    email_status: req.body.emailConsent && data.email ? 'subscribed' : 'none', wa_opt_in: req.body.whatsappConsent && data.phone ? 1 : 0,
  });
  await logActivity(contactId, 'created', `Added by ${req.user.name}`);
  if (Array.isArray(req.body.tags)) await addTags(contactId, req.body.tags);
  res.status(201).json({ id: contactId });
});

router.put('/contacts/:id', async (req, res) => {
  const contact = found(await one('SELECT * FROM contacts WHERE id = ?', [id(req)]), 'Contact');
  const data = contactFromBody(req.body);
  const patch = { ...data };
  const dupe = await one('SELECT id FROM contacts WHERE id <> ? AND ((email IS NOT NULL AND email = ?) OR (phone IS NOT NULL AND phone = ?))', [contact.id, data.email, data.phone]);
  if (dupe) throw new HttpError(409, 'Another contact already has that email or phone');
  // Consent changes are deliberate and logged. Unsubscribed contacts can only be re-subscribed with their own confirmation.
  if (req.body.emailStatus && req.body.emailStatus !== contact.email_status) {
    if (req.body.emailStatus === 'subscribed' && !req.body.consentConfirmed) throw new HttpError(400, 'Tick the box to confirm this person agreed to receive marketing email');
    if (['none', 'subscribed', 'unsubscribed'].includes(req.body.emailStatus)) {
      patch.email_status = req.body.emailStatus;
      await logActivity(contact.id, 'consent', `Email status set to ${req.body.emailStatus} by ${req.user.name}`);
    }
  }
  if (req.body.waOptIn !== undefined && Boolean(req.body.waOptIn) !== Boolean(contact.wa_opt_in)) {
    if (req.body.waOptIn && !req.body.consentConfirmed) throw new HttpError(400, 'Tick the box to confirm this person agreed to receive WhatsApp marketing');
    patch.wa_opt_in = req.body.waOptIn ? 1 : 0;
    await logActivity(contact.id, 'consent', `WhatsApp consent ${req.body.waOptIn ? 'recorded' : 'removed'} by ${req.user.name}`);
  }
  await update('contacts', contact.id, patch);
  if (Array.isArray(req.body.tags)) {
    const wanted = req.body.tags.map(cleanTag).filter(Boolean);
    await removeTags(contact.id, (contact.tags || []).filter((t) => !wanted.includes(t)));
    await addTags(contact.id, wanted);
  }
  if (Array.isArray(req.body.listIds)) {
    const wanted = req.body.listIds.map(Number).filter(Boolean);
    await query('DELETE FROM contact_lists WHERE contact_id = ?' + (wanted.length ? ` AND list_id NOT IN (${wanted.map(() => '?').join(',')})` : ''), [contact.id, ...wanted]);
    for (const listId of wanted) await addToList(contact.id, listId);
  }
  res.json({ ok: true });
});

router.delete('/contacts/:id', requireRole(), async (req, res) => {
  await query('DELETE FROM contacts WHERE id = ?', [id(req)]);
  res.json({ ok: true });
});

/** CSV is parsed in the browser; rows arrive as JSON. Consent has to be confirmed for the whole file. */
router.post('/contacts/import', async (req, res) => {
  const rows = Array.isArray(req.body.rows) ? req.body.rows.slice(0, 5000) : [];
  if (!rows.length) throw new HttpError(400, 'The file has no rows');
  const listIds = (Array.isArray(req.body.listIds) ? req.body.listIds : []).map(Number).filter(Boolean);
  const result = { created: 0, updated: 0, skipped: 0 };
  for (const row of rows) {
    const found = await upsertContact({
      name: row.name, email: row.email, phone: row.phone, company: row.company, source: clip(req.body.source, 120) || 'Import',
      tags: String(row.tags || '').split(/[;,]/).concat(req.body.tags || []).map(cleanTag).filter(Boolean),
      emailStatus: req.body.emailConsent ? 'subscribed' : undefined, waOptIn: Boolean(req.body.whatsappConsent), listIds,
    });
    if (!found) result.skipped += 1;
    else if (found.created) result.created += 1;
    else result.updated += 1;
  }
  res.json(result);
});

/* ---------- Lists ---------- */

router.get('/lists', async (req, res) => {
  res.json(await query(`SELECT l.id, l.name, l.description, COUNT(cl.contact_id) AS total
    FROM lists l LEFT JOIN contact_lists cl ON cl.list_id = l.id GROUP BY l.id ORDER BY l.name`));
});
router.post('/lists', async (req, res) => {
  const name = clip(req.body.name, 120);
  if (!name) throw new HttpError(400, 'Enter a list name', { name: 'Required' });
  res.status(201).json({ id: await insert('lists', { name, description: clip(req.body.description, 300) || null }) });
});
router.delete('/lists/:id', async (req, res) => {
  await query('DELETE FROM lists WHERE id = ?', [id(req)]);
  res.json({ ok: true });
});

/* ---------- Campaigns ---------- */

const audienceOf = (a = {}) => ({
  lists: (Array.isArray(a.lists) ? a.lists : []).map(Number).filter(Boolean),
  tags: (Array.isArray(a.tags) ? a.tags : []).map(cleanTag).filter(Boolean),
  all: Boolean(a.all),
});

function campaignRecord(body) {
  const channel = body.channel === 'whatsapp' ? 'whatsapp' : 'email';
  const name = clip(body.name, 150);
  const errors = {};
  if (!name) errors.name = 'Give the campaign a name';
  const ctaUrl = clip(body.cta_url, 300);
  if (ctaUrl && !/^(https:\/\/|\/)/.test(ctaUrl)) errors.cta_url = 'Use a full https:// address or a path such as /get-a-quote';
  if (Object.keys(errors).length) throw new HttpError(400, 'Please check the highlighted fields', errors);
  return {
    name, channel, subject: clip(body.subject, 250), preheader: clip(body.preheader, 250), header_image: clip(body.header_image, 300) || null,
    body: cleanHtml(clip(body.body, 100000)), cta_label: clip(body.cta_label, 60), cta_url: ctaUrl,
    wa_text: clip(body.wa_text, 4000), wa_template: clip(body.wa_template, 120), wa_language: clip(body.wa_language, 10) || 'en',
    audience: JSON.stringify(audienceOf(body.audience)),
  };
}

router.get('/campaigns', async (req, res) => {
  const rows = await query('SELECT id, name, channel, status, subject, scheduled_at, started_at, finished_at, created_at FROM campaigns ORDER BY id DESC LIMIT 200');
  for (const row of rows) row.stats = await campaignStats(row.id);
  res.json(rows);
});

router.post('/campaigns/audience-count', async (req, res) => {
  res.json({ total: await audienceCount(audienceOf(req.body.audience), req.body.channel === 'whatsapp' ? 'whatsapp' : 'email') });
});

router.get('/campaigns/:id', async (req, res) => {
  const campaign = found(await one('SELECT * FROM campaigns WHERE id = ?', [id(req)]), 'Campaign');
  res.json({ ...campaign, stats: await campaignStats(campaign.id), audienceTotal: await audienceCount(campaign.audience, campaign.channel) });
});

router.get('/campaigns/:id/recipients', async (req, res) => {
  res.json(await query(`SELECT r.status, r.error, r.sent_at, r.opened_at, r.clicked_at, r.open_count, r.click_count, c.name, c.email, c.phone
    FROM campaign_recipients r JOIN contacts c ON c.id = r.contact_id WHERE r.campaign_id = ? ORDER BY r.id LIMIT 300`, [id(req)]));
});

router.post('/campaigns', async (req, res) => {
  const record = campaignRecord(req.body);
  res.status(201).json({ id: await insert('campaigns', { ...record, created_by: req.user.id }) });
});

router.put('/campaigns/:id', async (req, res) => {
  const campaign = found(await one('SELECT status FROM campaigns WHERE id = ?', [id(req)]), 'Campaign');
  if (!['draft', 'scheduled', 'paused'].includes(campaign.status)) throw new HttpError(400, 'A campaign that has started cannot be edited. Duplicate it instead.');
  await update('campaigns', id(req), campaignRecord(req.body));
  res.json({ ok: true });
});

router.delete('/campaigns/:id', async (req, res) => {
  const campaign = found(await one('SELECT status FROM campaigns WHERE id = ?', [id(req)]), 'Campaign');
  if (campaign.status === 'sending') throw new HttpError(400, 'Pause the campaign before deleting it');
  await query('DELETE FROM campaigns WHERE id = ?', [id(req)]);
  res.json({ ok: true });
});

router.post('/campaigns/:id/duplicate', async (req, res) => {
  const c = found(await one('SELECT * FROM campaigns WHERE id = ?', [id(req)]), 'Campaign');
  const { id: _id, status, created_at, updated_at, started_at, finished_at, scheduled_at, ...rest } = c; // eslint-disable-line no-unused-vars
  res.status(201).json({ id: await insert('campaigns', { ...rest, name: `${c.name} (copy)`.slice(0, 150), audience: JSON.stringify(c.audience || {}), created_by: req.user.id }) });
});

router.get('/campaigns/:id/preview', async (req, res) => {
  const c = found(await one('SELECT * FROM campaigns WHERE id = ?', [id(req)]), 'Campaign');
  const sample = { name: 'Amina Wanjiru', email: 'amina@example.com', phone: '254700000000', token: 'preview' };
  res.json(renderEmail(c, sample));
});

router.post('/campaigns/:id/test', async (req, res) => {
  const c = found(await one('SELECT * FROM campaigns WHERE id = ?', [id(req)]), 'Campaign');
  const to = clip(req.body.to, 190).toLowerCase();
  if (c.channel !== 'email') throw new HttpError(400, 'Test sends are available for email campaigns');
  if (!isEmail(to)) throw new HttpError(400, 'Enter a valid email address');
  await sendEmailTo({ ...c, subject: `[Test] ${c.subject}` }, { name: req.user.name, email: to, token: 'test' });
  res.json({ ok: true });
});

router.post('/campaigns/:id/send', async (req, res) => {
  const total = await startCampaign(id(req));
  res.json({ ok: true, total });
});

router.post('/campaigns/:id/schedule', async (req, res) => {
  const at = new Date(String(req.body.at || ''));
  if (Number.isNaN(at.getTime()) || at.getTime() < Date.now() + 60000) throw new HttpError(400, 'Choose a time at least a minute from now');
  const c = found(await one('SELECT * FROM campaigns WHERE id = ?', [id(req)]), 'Campaign');
  if (!['draft', 'scheduled'].includes(c.status)) throw new HttpError(400, 'This campaign cannot be scheduled');
  await update('campaigns', c.id, { status: 'scheduled', scheduled_at: sqlDate(at) });
  res.json({ ok: true });
});

router.post('/campaigns/:id/pause', async (req, res) => {
  await query("UPDATE campaigns SET status = IF(status = 'sending', 'paused', IF(status = 'scheduled', 'draft', status)) WHERE id = ?", [id(req)]);
  res.json({ ok: true });
});

router.post('/campaigns/:id/resume', async (req, res) => {
  await query("UPDATE campaigns SET status = 'sending' WHERE id = ? AND status = 'paused'", [id(req)]);
  res.json({ ok: true });
});

/* ---------- Automations ---------- */

router.get('/automations/meta', (req, res) => res.json({ triggers: TRIGGERS, steps: STEP_TYPES }));

router.get('/automations', async (req, res) => {
  res.json(await query(`SELECT a.id, a.name, a.description, a.trigger_type, a.trigger_value, a.status,
    (SELECT COUNT(*) FROM automation_runs r WHERE r.automation_id = a.id) AS entered,
    (SELECT COUNT(*) FROM automation_runs r WHERE r.automation_id = a.id AND r.status = 'done') AS completed
    FROM automations a ORDER BY a.id DESC`));
});

router.get('/automations/:id', async (req, res) => {
  const a = found(await one('SELECT * FROM automations WHERE id = ?', [id(req)]), 'Automation');
  const runs = await query(`SELECT r.status, r.step_index, r.next_run_at, r.log, c.name, c.email, c.phone
    FROM automation_runs r JOIN contacts c ON c.id = r.contact_id WHERE r.automation_id = ? ORDER BY r.id DESC LIMIT 50`, [a.id]);
  res.json({ ...a, runs });
});

function automationRecord(body) {
  const name = clip(body.name, 150);
  if (!name) throw new HttpError(400, 'Give the automation a name', { name: 'Required' });
  if (!Object.hasOwn(TRIGGERS, body.trigger_type)) throw new HttpError(400, 'Choose a trigger', { trigger_type: 'Required' });
  return {
    name, description: clip(body.description, 300) || null, trigger_type: body.trigger_type,
    trigger_value: clip(body.trigger_value, 120) || null, steps: JSON.stringify(cleanSteps(body.steps)),
  };
}

router.post('/automations', async (req, res) => res.status(201).json({ id: await insert('automations', automationRecord(req.body)) }));
router.put('/automations/:id', async (req, res) => {
  found(await one('SELECT id FROM automations WHERE id = ?', [id(req)]), 'Automation');
  await update('automations', id(req), automationRecord(req.body));
  res.json({ ok: true });
});
router.post('/automations/:id/status', async (req, res) => {
  const status = ['active', 'paused', 'draft'].includes(req.body.status) ? req.body.status : null;
  if (!status) throw new HttpError(400, 'Unknown status');
  const a = found(await one('SELECT steps FROM automations WHERE id = ?', [id(req)]), 'Automation');
  if (status === 'active' && !(a.steps || []).length) throw new HttpError(400, 'Add at least one step before turning it on');
  await update('automations', id(req), { status });
  res.json({ ok: true });
});
router.delete('/automations/:id', async (req, res) => {
  await query('DELETE FROM automations WHERE id = ?', [id(req)]);
  res.json({ ok: true });
});

/* ---------- Conversations ---------- */

router.get('/conversations', async (req, res) => {
  const status = req.query.status === 'closed' ? 'closed' : 'open';
  res.json(await query(`SELECT cv.id, cv.channel, cv.external_id, cv.name, cv.status, cv.unread, cv.preview, cv.last_message_at, c.email
    FROM conversations cv LEFT JOIN contacts c ON c.id = cv.contact_id WHERE cv.status = ? ORDER BY cv.last_message_at DESC LIMIT 200`, [status]));
});

router.get('/conversations/:id', async (req, res) => {
  const conversation = found(await one('SELECT * FROM conversations WHERE id = ?', [id(req)]), 'Conversation');
  await query('UPDATE conversations SET unread = 0 WHERE id = ?', [conversation.id]);
  const messages = await query(`SELECT m.id, m.direction, m.body, m.status, m.error, m.created_at, u.name AS sender
    FROM messages m LEFT JOIN users u ON u.id = m.sender_user_id WHERE m.conversation_id = ? ORDER BY m.id`, [conversation.id]);
  const windowOpen = conversation.channel === 'web'
    || Boolean(conversation.last_inbound_at && Date.now() - new Date(conversation.last_inbound_at).getTime() < 24 * 3600000);
  res.json({ ...conversation, messages, windowOpen });
});

router.post('/conversations/:id/reply', limiter(120, 10), async (req, res) => {
  const messageId = await reply(id(req), req.user.id, req.body.body);
  res.status(201).json({ id: messageId });
});

router.post('/conversations/:id/status', async (req, res) => {
  await query('UPDATE conversations SET status = ? WHERE id = ?', [req.body.status === 'closed' ? 'closed' : 'open', id(req)]);
  res.json({ ok: true });
});

/* ---------- AI ---------- */

router.post('/ai/generate', limiter(40, 10), async (req, res) => {
  const out = await generate({ kind: req.body.kind, prompt: req.body.prompt, tone: req.body.tone, history: req.body.history });
  // Anything that will become HTML is cleaned before it reaches the editor.
  if (typeof out.body === 'string') out.body = cleanHtml(out.body);
  res.json(out);
});

export default router;

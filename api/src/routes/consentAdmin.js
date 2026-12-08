// Dashboard > CRM & Marketing > Cookie consent & audience. Figures from the cookie banner, the visitors who answered
// it, what they read (with analytics consent), and the marketing audience (with marketing consent).
import { Router } from 'express';
import { one, query } from '../db.js';
import { requireRole } from '../middleware.js';
import { clip, HttpError, sqlDate } from '../lib/util.js';
import { addTags, cleanTag, logActivity } from '../services/crm.js';
import { audienceRows, visitorFilter } from '../services/visitors.js';

const router = Router();
router.use(requireRole('sales', 'editor'));

const parse = (v) => (typeof v === 'string' ? (() => { try { return JSON.parse(v); } catch { return {}; } })() : v || {});
const dayKey = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10));

router.get('/summary', async (req, res) => {
  const days = Math.min(365, Math.max(7, Number(req.query.days) || 30));
  const since = new Date(Date.now() - (days - 1) * 86400000);
  const sinceDay = since.toISOString().slice(0, 10);
  const [totals, daily, sources, devices, interestRows, views, recent] = await Promise.all([
    one(`SELECT COUNT(*) AS visitors, SUM(consent_action = 'accept_all') AS accept_all, SUM(consent_action = 'reject_all') AS reject_all,
      SUM(consent_action = 'custom') AS custom, SUM(consent_action = 'withdraw') AS withdraw,
      SUM(analytics) AS analytics, SUM(marketing) AS marketing, SUM(functional) AS functional,
      SUM(contact_id IS NOT NULL) AS linked, SUM(marketing = 1 AND contact_id IS NOT NULL) AS marketing_linked FROM visitors`),
    query('SELECT * FROM consent_daily WHERE day >= ? ORDER BY day', [sinceDay]),
    query(`SELECT COALESCE(first_source, 'direct') AS source, COUNT(*) AS visitors, SUM(marketing) AS marketing, SUM(contact_id IS NOT NULL) AS linked
      FROM visitors WHERE first_seen >= ? GROUP BY COALESCE(first_source, 'direct') ORDER BY visitors DESC LIMIT 10`, [sqlDate(since)]),
    query("SELECT COALESCE(device, 'unknown') AS device, COUNT(*) AS visitors FROM visitors GROUP BY COALESCE(device, 'unknown') ORDER BY visitors DESC"),
    query('SELECT interests, marketing FROM visitors WHERE analytics = 1 AND interests IS NOT NULL ORDER BY last_seen DESC LIMIT 5000'),
    one('SELECT COUNT(*) AS pageviews, COUNT(DISTINCT visitor_id) AS visitors FROM visitor_pageviews WHERE created_at >= ?', [sqlDate(since)]),
    query(`SELECT v.visitor_id, v.consent_action, v.consent_at, v.analytics, v.marketing, v.functional, v.first_source, c.name
      FROM visitors v LEFT JOIN contacts c ON c.id = v.contact_id ORDER BY v.consent_at DESC LIMIT 8`),
  ]);
  // One row per day, zeros included, for the chart.
  const byDay = new Map(daily.map((d) => [dayKey(d.day), d]));
  const series = Array.from({ length: days }, (_, i) => {
    const day = new Date(since.getTime() + i * 86400000).toISOString().slice(0, 10);
    const d = byDay.get(day) || {};
    return { day, shown: Number(d.shown || 0), accept_all: Number(d.accept_all || 0), reject_all: Number(d.reject_all || 0), custom: Number(d.custom || 0), withdraw: Number(d.withdraw || 0), settings_opened: Number(d.settings_opened || 0) };
  });
  const sum = (key) => series.reduce((n, d) => n + d[key], 0);
  const answered = sum('accept_all') + sum('reject_all') + sum('custom') + sum('withdraw');
  const interests = new Map();
  for (const row of interestRows) {
    for (const [topic, count] of Object.entries(parse(row.interests))) {
      const item = interests.get(topic) || { topic, visitors: 0, marketing: 0, views: 0 };
      item.visitors += 1; item.views += Number(count) || 0; if (row.marketing) item.marketing += 1;
      interests.set(topic, item);
    }
  }
  const n = (v) => Number(v || 0);
  res.json({
    days,
    totals: Object.fromEntries(Object.entries(totals || {}).map(([k, v]) => [k, n(v)])),
    period: { shown: sum('shown'), answered, accept_all: sum('accept_all'), reject_all: sum('reject_all'), custom: sum('custom'), withdraw: sum('withdraw'), settings_opened: sum('settings_opened'), pageviews: n(views?.pageviews), tracked_visitors: n(views?.visitors) },
    series, sources: sources.map((s) => ({ ...s, visitors: n(s.visitors), marketing: n(s.marketing), linked: n(s.linked) })),
    devices: devices.map((d) => ({ ...d, visitors: n(d.visitors) })),
    interests: [...interests.values()].sort((a, b) => b.visitors - a.visitors).slice(0, 12),
    recent,
  });
});

router.get('/visitors', async (req, res) => {
  const { where, params } = visitorFilter(req.query);
  const page = Math.max(1, Number(req.query.page) || 1);
  const per = 25;
  const [{ total }, rows] = await Promise.all([
    one(`SELECT COUNT(*) AS total FROM visitors v LEFT JOIN contacts c ON c.id = v.contact_id WHERE ${where}`, params),
    query(`SELECT v.visitor_id, v.contact_id, v.analytics, v.marketing, v.functional, v.consent_action, v.consent_at, v.first_seen, v.last_seen,
        v.visits, v.pageviews, v.forms, v.first_source, v.device, v.interests, c.name, c.email, c.phone
      FROM visitors v LEFT JOIN contacts c ON c.id = v.contact_id WHERE ${where} ORDER BY v.last_seen DESC LIMIT ${per} OFFSET ${(page - 1) * per}`, params),
  ]);
  res.json({ rows: rows.map((r) => ({ ...r, interests: parse(r.interests) })), total: Number(total), page, pages: Math.max(1, Math.ceil(Number(total) / per)) });
});

router.get('/visitors/:id', async (req, res) => {
  const visitor = await one('SELECT * FROM visitors WHERE visitor_id = ?', [clip(req.params.id, 64)]);
  if (!visitor) throw new HttpError(404, 'Visitor not found');
  const [contact, history, pages, leads] = await Promise.all([
    visitor.contact_id ? one('SELECT id, name, email, phone, company, email_status, wa_opt_in, tags, source, created_at FROM contacts WHERE id = ?', [visitor.contact_id]) : null,
    query('SELECT action, analytics, marketing, functional, policy_version, page, source, device, created_at FROM consent_log WHERE visitor_id = ? ORDER BY id DESC LIMIT 50', [visitor.visitor_id]),
    query('SELECT path, title, source, created_at FROM visitor_pageviews WHERE visitor_id = ? ORDER BY id DESC LIMIT 200', [visitor.visitor_id]),
    query('SELECT id, ref, type, stage, created_at FROM leads WHERE visitor_id = ? ORDER BY id DESC LIMIT 20', [visitor.visitor_id]),
  ]);
  res.json({ visitor: { ...visitor, interests: parse(visitor.interests), first_utm: parse(visitor.first_utm) }, contact, history, pages, leads });
});

// Marketing audience: visitors who allowed marketing. Contact details only where the visitor sent a form.
router.get('/audience.csv', async (req, res) => {
  const rows = await audienceRows(req.query);
  const cell = (v) => {
    let text = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`; // stops spreadsheet formula injection
    return `"${text.replace(/"/g, '""')}"`;
  };
  const header = ['visitor_id', 'name', 'email', 'phone', 'email_marketing_ok', 'whatsapp_marketing_ok', 'interests', 'visits', 'pageviews', 'forms', 'first_source', 'last_source', 'device', 'first_seen', 'last_seen'];
  const iso = (d) => (d instanceof Date ? d.toISOString() : d || '');
  const lines = rows.map((r) => [r.visitor_id, r.name, r.email, r.phone && `+${r.phone}`, r.email_status === 'subscribed' ? 'yes' : 'no', r.wa_opt_in ? 'yes' : 'no',
    Object.entries(parse(r.interests)).sort((a, b) => b[1] - a[1]).map(([k]) => k).join(';'), r.visits, r.pageviews, r.forms, r.first_source, r.last_source, r.device, iso(r.first_seen), iso(r.last_seen)].map(cell).join(','));
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="marketing-audience.csv"' });
  res.send([header.join(','), ...lines].join('\r\n'));
});

// Tag the CRM contacts in a marketing segment (for example everyone who read about waterproofing), so a campaign
// can target them. Campaigns still only email people whose email status is "subscribed".
router.post('/tag', async (req, res) => {
  const tag = cleanTag(req.body.tag || '');
  if (!tag) throw new HttpError(400, 'Enter a tag');
  const rows = (await audienceRows({ interest: req.body.interest, source: req.body.source })).filter((r) => r.email || r.phone);
  const ids = [...new Set((await query(`SELECT DISTINCT contact_id FROM visitors WHERE visitor_id IN (${rows.map(() => '?').join(',') || 'NULL'}) AND contact_id IS NOT NULL`, rows.map((r) => r.visitor_id))).map((r) => r.contact_id))];
  for (const contactId of ids) {
    await addTags(contactId, [tag]);
    await logActivity(contactId, 'tag', `Tagged "${tag}" from the cookie audience by ${req.user.name}`);
  }
  res.json({ tagged: ids.length, tag });
});

export default router;

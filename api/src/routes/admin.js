import { mkdir, writeFile } from 'node:fs/promises';
import { isIP } from 'node:net';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { config } from '../config.js';
import { getSetting, insert, one, query, setSetting, update } from '../db.js';
import { requireAuth, requireRole, resetBlockedCache } from '../middleware.js';
import { resources } from '../resources.js';
import { buildRecord } from '../lib/content.js';
import { LEAD_STAGES } from '../lib/rules.js';
import { clip, formatEAT, HttpError, isEmail, slugify, sqlDate, token } from '../lib/util.js';
import { runBackup } from '../services/backup.js';
import { integrationStatus, refreshAnalytics } from '../services/integrations.js';
import { alertTeam, channels, notify } from '../services/notify.js';
import { checkPasswordStrength, hashPassword, securityDefaults } from './auth.js';
import blogAdmin from './blogAdmin.js';
import pageBuilder from './pageBuilder.js';
import profile from './profile.js';
import studio from './studio.js';
import cms from './cms.js';
import serverAdmin from './serverAdmin.js';
import { monthlyReport, reportText } from '../services/report.js';
import marketing from './marketing.js';
import { PUBLIC_SITE_KEYS } from './public.js';
import runtimeSettings from './runtimeSettings.js';

const router = Router();
router.use(requireAuth);

router.use('/marketing', marketing);
router.use('/blog', blogAdmin);
router.use('/page-builder', pageBuilder);
router.use('/profile', profile);
router.use('/studio', studio);
router.use('/cms', cms);
router.use('/server', serverAdmin);

router.get('/report', requireRole('sales', 'editor'), async (req, res) => {
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(req.query.month || '') ? req.query.month : new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 7);
  res.json(await monthlyReport(month));
});
router.post('/report/email', requireRole('sales', 'editor'), async (req, res) => {
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(req.body.month || '') ? req.body.month : new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 7);
  await alertTeam(`Website report: ${month}`, reportText(await monthlyReport(month)));
  res.json({ ok: true });
});
router.use('/settings', runtimeSettings);

const adminOnly = requireRole();
const sales = requireRole('sales');
const editor = requireRole('editor');
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 12 * 1024 * 1024, files: 1 } });
const id = (req) => Number.parseInt(req.params.id, 10) || 0;

/* ---------- Overview ---------- */

router.get('/overview', async (req, res) => {
  const data = { channels: channels() };
  if (req.user.role !== 'editor') {
    const [stages, counts, events, upcoming, recent, problems] = await Promise.all([
      query('SELECT stage, COUNT(*) AS total FROM leads GROUP BY stage'),
      one(`SELECT
        (SELECT COUNT(*) FROM leads WHERE created_at > UTC_TIMESTAMP() - INTERVAL 30 DAY) AS leads30,
        (SELECT COUNT(*) FROM leads WHERE stage NOT IN ('won','lost') AND follow_up_at <= UTC_TIMESTAMP()) AS overdue,
        (SELECT COUNT(*) FROM subscribers WHERE status = 'confirmed') AS subscribers`),
      query("SELECT type, COUNT(*) AS total FROM events WHERE created_at > UTC_TIMESTAMP() - INTERVAL 30 DAY GROUP BY type"),
      query(`SELECT b.id, b.slot, b.kind, b.status, l.name FROM bookings b JOIN leads l ON l.id = b.lead_id
        WHERE b.slot >= UTC_TIMESTAMP() AND b.status <> 'cancelled' ORDER BY b.slot LIMIT 5`),
      query('SELECT id, ref, name, type, stage, source, created_at FROM leads ORDER BY id DESC LIMIT 6'),
      one(`SELECT COUNT(*) AS total FROM notifications WHERE status IN ('failed','skipped')
        AND created_at > UTC_TIMESTAMP() - INTERVAL 7 DAY`),
    ]);
    Object.assign(data, { stages, ...counts, events, upcoming, recent, undelivered: problems.total });
  }
  res.json(data);
});

/* ---------- Dashboard: figures for the chosen period, compared with the period before it ---------- */

const NAIROBI = 3 * 3600000;
const dayKey = (ms) => new Date(ms + NAIROBI).toISOString().slice(0, 10);
// Created dates are stored in UTC; days are counted in Nairobi time.
const eatDay = (column) => `DATE_FORMAT(${column} + INTERVAL 3 HOUR, '%Y-%m-%d')`;

router.get('/dashboard', async (req, res) => {
  const days = [7, 30, 90, 365].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
  const today = Date.parse(`${dayKey(Date.now())}T00:00:00Z`) - NAIROBI;
  const start = today - (days - 1) * 86400000;
  const from = sqlDate(start);
  const previous = sqlDate(start - days * 86400000);
  const keys = Array.from({ length: days }, (_, i) => dayKey(start + i * 86400000));
  const data = { days, from: keys[0], to: keys.at(-1), previousFrom: dayKey(start - days * 86400000), previousTo: dayKey(start - 86400000) };
  // Enquiries are private: editors see the website content figures only.
  if (req.user.role === 'editor') {
    const content = await one(`SELECT
      (SELECT COUNT(*) FROM projects WHERE status = 'published') AS projects,
      (SELECT COUNT(*) FROM posts WHERE status = 'published') AS posts,
      (SELECT COUNT(*) FROM services WHERE status = 'published') AS services`);
    return res.json({ ...data, content });
  }

  const daily = (sql) => query(sql, [previous]);
  const [leadRows, bookingRows, clickRows, stages, sources, services, recent, upcoming, followUps, feed] = await Promise.all([
    daily(`SELECT ${eatDay('created_at')} AS d, COUNT(*) AS total, SUM(stage = 'won') AS won FROM leads WHERE created_at >= ? GROUP BY d`),
    daily(`SELECT ${eatDay('l.created_at')} AS d, COUNT(*) AS total FROM bookings b JOIN leads l ON l.id = b.lead_id WHERE l.created_at >= ? GROUP BY d`),
    daily(`SELECT ${eatDay('created_at')} AS d, COUNT(*) AS total FROM events WHERE type IN ('call_click','whatsapp_click','email_click') AND created_at >= ? GROUP BY d`),
    query('SELECT stage, COUNT(*) AS total FROM leads WHERE created_at >= ? GROUP BY stage', [from]),
    query("SELECT COALESCE(NULLIF(source, ''), 'direct') AS label, COUNT(*) AS total FROM leads WHERE created_at >= ? GROUP BY label ORDER BY total DESC", [from]),
    query("SELECT COALESCE(NULLIF(service, ''), 'Not stated') AS label, COUNT(*) AS total FROM leads WHERE created_at >= ? GROUP BY label ORDER BY total DESC LIMIT 5", [from]),
    query('SELECT id, ref, name, type, service, stage, created_at FROM leads ORDER BY id DESC LIMIT 5'),
    query(`SELECT b.id, b.slot, b.kind, b.status, l.name, l.id AS lead_id FROM bookings b JOIN leads l ON l.id = b.lead_id
      WHERE b.slot >= UTC_TIMESTAMP() AND b.status <> 'cancelled' ORDER BY b.slot LIMIT 4`),
    query("SELECT id, ref, name, follow_up_at FROM leads WHERE stage NOT IN ('won','lost') AND follow_up_at IS NOT NULL ORDER BY follow_up_at LIMIT 5"),
    query(`SELECT * FROM (
      SELECT * FROM (SELECT 'lead' AS kind, CONCAT(name, ' sent a ', type, ' enquiry') AS text, created_at AS at FROM leads ORDER BY id DESC LIMIT 6) AS a
      UNION ALL SELECT * FROM (SELECT 'booking', CONCAT(l.name, ' asked for a ', REPLACE(b.kind, '_', ' ')), l.created_at FROM bookings b JOIN leads l ON l.id = b.lead_id ORDER BY b.id DESC LIMIT 4) AS b
      UNION ALL SELECT * FROM (SELECT 'subscriber', 'New newsletter signup', created_at FROM subscribers ORDER BY id DESC LIMIT 4) AS c
      UNION ALL SELECT * FROM (SELECT 'problem', CONCAT('Undelivered ', IF(channel = 'email', 'email', 'WhatsApp'), ' message'), created_at FROM notifications WHERE status IN ('failed','skipped') ORDER BY id DESC LIMIT 3) AS d
    ) AS feed ORDER BY at DESC LIMIT 5`),
  ]);

  const series = (rows, field = 'total') => {
    const found = new Map(rows.map((r) => [r.d, Number(r[field] || 0)]));
    const value = (i) => found.get(dayKey(start + i * 86400000)) || 0;
    const now = Array.from({ length: days }, (_, i) => value(i));
    const before = Array.from({ length: days }, (_, i) => value(i - days));
    const sum = (list) => list.reduce((a, b) => a + b, 0);
    return { series: now, value: sum(now), previous: sum(before), before };
  };
  const leads = series(leadRows);
  const won = series(leadRows, 'won');
  const rate = (part, whole) => (whole ? Math.round((part / whole) * 1000) / 10 : 0);
  Object.assign(data, {
    keys,
    kpis: {
      leads, bookings: series(bookingRows), clicks: series(clickRows),
      conversion: {
        value: rate(won.value, leads.value), previous: rate(won.previous, leads.previous),
        series: won.series.map((w, i) => rate(w, leads.series[i])),
      },
    },
    stages, services, recent, upcoming, followUps, feed,
    sources: sources.length > 5 ? [...sources.slice(0, 4), { label: 'Other', total: sources.slice(4).reduce((a, s) => a + Number(s.total), 0) }] : sources,
  });
  res.json(data);
});

/* ---------- Content (generic CRUD with change history) ---------- */

router.get('/schema', async (req, res) => {
  const allowed = Object.entries(resources)
    .filter(([, r]) => req.user.role === 'admin' || r.roles.includes(req.user.role));
  res.json(Object.fromEntries(allowed));
});

router.get('/options/:source', editor, async (req, res) => {
  if (req.params.source === 'team') return res.json(await query('SELECT id, name FROM team ORDER BY name'));
  if (req.params.source === 'services') return res.json(await query('SELECT slug, title FROM services ORDER BY sort_order'));
  throw new HttpError(404, 'Not found');
});

function resourceFor(req) {
  const name = req.params.resource;
  const resource = Object.hasOwn(resources, name) ? resources[name] : null;
  if (!resource) throw new HttpError(404, 'Unknown content type');
  if (req.user.role !== 'admin' && !resource.roles.includes(req.user.role)) {
    throw new HttpError(403, 'Your role does not allow this');
  }
  return { name, resource };
}

const urlPrefix = { posts: '/blog/', services: '/services/', projects: '/projects/', locations: '/locations/', industries: '/industries/', pages: '/p/' };

const revise = (req, entity, entityId, action, data) => insert('revisions', {
  entity, entity_id: entityId, user_id: req.user.id, action, data: JSON.stringify(data),
});

router.get('/content/:resource', async (req, res) => {
  const { name, resource } = resourceFor(req);
  res.json(await query(`SELECT * FROM ?? ORDER BY ${resource.orderBy}`, [name]));
});

router.get('/content/:resource/:id', async (req, res) => {
  const { name } = resourceFor(req);
  const row = await one('SELECT * FROM ?? WHERE id = ?', [name, id(req)]);
  if (!row) throw new HttpError(404, 'Not found');
  res.json(row);
});

router.get('/content/:resource/:id/history', async (req, res) => {
  const { name } = resourceFor(req);
  res.json(await query(`SELECT r.id, r.action, r.data, r.created_at, u.name AS user FROM revisions r
    LEFT JOIN users u ON u.id = r.user_id WHERE entity = ? AND entity_id = ? ORDER BY r.id DESC LIMIT 30`, [name, id(req)]));
});

router.post('/content/:resource', async (req, res) => {
  const { name, resource } = resourceFor(req);
  const record = buildRecord(resource, req.body);
  const newId = await insert(name, record);
  await revise(req, name, newId, 'create', record);
  res.status(201).json({ id: newId });
});

router.put('/content/:resource/:id', async (req, res) => {
  const { name, resource } = resourceFor(req);
  const current = await one('SELECT * FROM ?? WHERE id = ?', [name, id(req)]);
  if (!current) throw new HttpError(404, 'Not found');
  const record = buildRecord(resource, req.body);
  await update(name, current.id, record);
  // Changing a live URL creates a 301 so old links keep working.
  const prefix = urlPrefix[name];
  if (prefix && current.slug !== record.slug && current.status === 'published') {
    const from = `${prefix}${current.slug}`;
    const to = `${prefix}${record.slug}`;
    await query('DELETE FROM redirects WHERE from_path = ?', [to]);
    await query('UPDATE redirects SET to_path = ? WHERE to_path = ?', [to, from]);
    await query('INSERT INTO redirects (from_path, to_path) VALUES (?, ?) ON DUPLICATE KEY UPDATE to_path = ?', [from, to, to]);
  }
  await revise(req, name, current.id, 'update', current); // the previous version, for restore
  res.json({ id: current.id });
});

router.delete('/content/:resource/:id', async (req, res) => {
  const { name } = resourceFor(req);
  const current = await one('SELECT * FROM ?? WHERE id = ?', [name, id(req)]);
  if (!current) throw new HttpError(404, 'Not found');
  await revise(req, name, current.id, 'delete', current);
  await query('DELETE FROM ?? WHERE id = ?', [name, current.id]);
  // Do not leave 301s pointing at a page that no longer exists.
  if (urlPrefix[name]) await query('DELETE FROM redirects WHERE to_path = ?', [`${urlPrefix[name]}${current.slug}`]);
  res.json({ ok: true });
});

/* ---------- Media ---------- */

router.get('/media', editor, async (req, res) => {
  res.json(await query('SELECT * FROM media ORDER BY id DESC LIMIT 200'));
});

router.post('/media', editor, upload.single('file'), async (req, res) => {
  const alt = clip(req.body.alt, 300);
  if (!alt) throw new HttpError(400, 'Add a description (alt text) for the image', { alt: 'Required' });
  if (!req.file) throw new HttpError(400, 'Choose an image');
  const base = `${slugify(path.parse(req.file.originalname).name).slice(0, 60) || 'image'}-${token(4)}`;
  const folder = path.join(config.uploadDir, 'media');
  await mkdir(folder, { recursive: true });
  let size = 0;
  try {
    // Re-encoding strips metadata (including GPS) and rejects anything that is not an image.
    for (const width of [640, 1280]) {
      const output = await sharp(req.file.buffer, { limitInputPixels: 60e6 }).rotate()
        .resize({ width, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
      await writeFile(path.join(folder, `${base}-${width}.webp`), output);
      size = output.length;
    }
  } catch {
    throw new HttpError(400, 'That file is not a supported image');
  }
  const url = `/uploads/media/${base}-1280.webp`;
  const mediaId = await insert('media', {
    filename: `${base}.webp`, url, alt, mime: 'image/webp', size, uploaded_by: req.user.id,
  });
  res.status(201).json({ id: mediaId, url, alt });
});

/* ---------- Leads (CRM) ---------- */

function leadFilters(req) {
  const where = ['1 = 1'];
  const params = [];
  if (LEAD_STAGES.includes(req.query.stage)) { where.push('l.stage = ?'); params.push(req.query.stage); }
  if (req.query.type) { where.push('l.type = ?'); params.push(clip(req.query.type, 20)); }
  if (req.query.q) {
    const like = `%${clip(req.query.q, 100).replace(/[\\%_]/g, '\\$&')}%`;
    where.push('(l.name LIKE ? OR l.email LIKE ? OR l.phone LIKE ? OR l.ref LIKE ?)');
    params.push(like, like, like, like);
  }
  return { where: where.join(' AND '), params };
}

router.get('/leads', sales, async (req, res) => {
  const { where, params } = leadFilters(req);
  res.json(await query(`SELECT l.*, u.name AS owner FROM leads l LEFT JOIN users u ON u.id = l.assigned_to
    WHERE ${where} ORDER BY l.id DESC LIMIT 500`, params));
});

router.get('/leads/export.xlsx', sales, async (req, res) => {
  const { where, params } = leadFilters(req);
  const rows = await query(`SELECT l.*, u.name AS owner FROM leads l LEFT JOIN users u ON u.id = l.assigned_to
    WHERE ${where} ORDER BY l.id DESC`, params);
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet('Leads');
  const columns = ['ref', 'created_at', 'type', 'stage', 'name', 'phone', 'email', 'service', 'county', 'town', 'location', 'budget',
    'message', 'source', 'page', 'device', 'owner', 'follow_up_at'];
  sheet.columns = columns.map((key) => ({ header: key.replace(/_/g, ' ').toUpperCase(), key, width: key === 'message' ? 50 : 18 }));
  // Values are written as plain strings, never as formulas.
  rows.forEach((row) => sheet.addRow(Object.fromEntries(columns.map((c) => [c, row[c] ?? '']))));
  sheet.getRow(1).font = { bold: true };
  res.attachment(`pawil-leads-${new Date().toISOString().slice(0, 10)}.xlsx`);
  await book.xlsx.write(res);
  res.end();
});

router.get('/leads/:id', sales, async (req, res) => {
  const lead = await one('SELECT * FROM leads WHERE id = ?', [id(req)]);
  if (!lead) throw new HttpError(404, 'Not found');
  const [notes, messages, staff] = await Promise.all([
    query(`SELECT n.*, u.name AS user FROM lead_notes n LEFT JOIN users u ON u.id = n.user_id
      WHERE lead_id = ? ORDER BY n.id DESC`, [lead.id]),
    query('SELECT id, channel, recipient, subject, status, error, created_at FROM notifications WHERE lead_id = ? ORDER BY id', [lead.id]),
    query("SELECT id, name FROM users WHERE active = 1 AND role IN ('admin','sales') ORDER BY name"),
  ]);
  res.json({ ...lead, notes, messages, staff });
});

router.patch('/leads/:id', sales, async (req, res) => {
  const lead = await one('SELECT * FROM leads WHERE id = ?', [id(req)]);
  if (!lead) throw new HttpError(404, 'Not found');
  const changes = {};
  if (LEAD_STAGES.includes(req.body.stage)) changes.stage = req.body.stage;
  if ('assigned_to' in req.body) changes.assigned_to = Number(req.body.assigned_to) || null;
  if ('follow_up_at' in req.body) {
    changes.follow_up_at = Date.parse(req.body.follow_up_at) ? sqlDate(req.body.follow_up_at) : null;
    changes.follow_up_notified = 0;
  }
  await update('leads', lead.id, changes);
  await revise(req, 'leads', lead.id, 'update', lead);
  res.json({ ok: true });
});

router.post('/leads/:id/notes', sales, async (req, res) => {
  const note = clip(req.body.note, 4000);
  if (!note) throw new HttpError(400, 'Write a note first');
  await insert('lead_notes', { lead_id: id(req), user_id: req.user.id, note });
  res.status(201).json({ ok: true });
});

router.get('/leads/:id/attachment', sales, async (req, res) => {
  const lead = await one('SELECT ref, attachment FROM leads WHERE id = ?', [id(req)]);
  if (!lead?.attachment) throw new HttpError(404, 'No attachment');
  res.download(path.join(config.privateDir, path.basename(lead.attachment)), `${lead.ref}${path.extname(lead.attachment)}`);
});

router.get('/bookings', sales, async (req, res) => {
  res.json(await query(`SELECT b.*, l.name, l.phone, l.email, l.ref FROM bookings b
    JOIN leads l ON l.id = b.lead_id ORDER BY b.slot DESC LIMIT 300`));
});

router.patch('/bookings/:id', sales, async (req, res) => {
  const booking = await one(`SELECT b.*, l.name, l.phone, l.email FROM bookings b JOIN leads l ON l.id = b.lead_id
    WHERE b.id = ?`, [id(req)]);
  const next = req.body.status;
  if (!booking || !['requested', 'confirmed', 'done', 'cancelled'].includes(next)) throw new HttpError(400, 'Invalid update');
  await update('bookings', booking.id, { status: next });
  await revise(req, 'bookings', booking.id, 'update', { status: booking.status });
  if (['confirmed', 'cancelled'].includes(next) && next !== booking.status) {
    const body = `Hello ${booking.name}, your Pawil Ventures ${booking.kind.replace('_', ' ')} on ${formatEAT(booking.slot)} (EAT) is ${next}.`;
    await notify({ channel: 'whatsapp', recipient: booking.phone, body, template: 'reminder', leadId: booking.lead_id });
    if (booking.email) await notify({ channel: 'email', recipient: booking.email, subject: `Appointment ${next}`, body, leadId: booking.lead_id });
  }
  res.json({ ok: true });
});

router.get('/subscribers', sales, async (req, res) => {
  res.json(await query('SELECT id, email, status, created_at, confirmed_at FROM subscribers ORDER BY id DESC LIMIT 1000'));
});

/* ---------- Analytics and AI search (GEO) ---------- */

router.get('/analytics', requireRole('editor', 'sales'), async (req, res) => {
  const [cache, sources, pages, status] = await Promise.all([
    query('SELECT * FROM analytics_cache'),
    query("SELECT source AS label, COUNT(*) AS value FROM leads WHERE created_at > UTC_TIMESTAMP() - INTERVAL 28 DAY GROUP BY source ORDER BY value DESC LIMIT 10"),
    query("SELECT page AS label, COUNT(*) AS value FROM leads WHERE created_at > UTC_TIMESTAMP() - INTERVAL 28 DAY GROUP BY page ORDER BY value DESC LIMIT 10"),
    integrationStatus(),
  ]);
  res.json({
    ...Object.fromEntries(cache.map((r) => [r.k, { ...r.data, fetchedAt: r.fetched_at }])),
    enquirySources: sources, enquiryPages: pages, status,
  });
});

router.post('/analytics/refresh', adminOnly, async (req, res) => {
  res.json({ errors: await refreshAnalytics() });
});

router.get('/geo', requireRole('editor'), async (req, res) => {
  const [crawlers, crawledPages, referrals, mentions] = await Promise.all([
    query('SELECT bot AS label, COUNT(*) AS value, MAX(created_at) AS last FROM ai_crawler_hits WHERE created_at > UTC_TIMESTAMP() - INTERVAL 28 DAY GROUP BY bot ORDER BY value DESC'),
    query('SELECT path AS label, COUNT(*) AS value FROM ai_crawler_hits WHERE created_at > UTC_TIMESTAMP() - INTERVAL 28 DAY GROUP BY path ORDER BY value DESC LIMIT 10'),
    query('SELECT engine AS label, COUNT(*) AS value FROM ai_referrals WHERE created_at > UTC_TIMESTAMP() - INTERVAL 28 DAY GROUP BY engine ORDER BY value DESC'),
    query('SELECT * FROM ai_mentions ORDER BY id DESC LIMIT 100'),
  ]);
  res.json({ crawlers, crawledPages, referrals, mentions });
});

router.post('/geo/mentions', requireRole('editor'), async (req, res) => {
  const engine = ['ChatGPT', 'Gemini', 'Perplexity', 'Claude', 'Copilot'].find((e) => e === req.body.engine);
  const question = clip(req.body.query, 250);
  if (!engine || !question) throw new HttpError(400, 'Choose an engine and enter the question you asked');
  await insert('ai_mentions', {
    engine, query: question, mentioned: req.body.mentioned ? 1 : 0, notes: clip(req.body.notes, 2000), user_id: req.user.id,
  });
  res.status(201).json({ ok: true });
});

/* ---------- Users and roles ---------- */

router.get('/users', adminOnly, async (req, res) => {
  res.json(await query('SELECT id, name, email, role, active, totp_enabled, created_at FROM users ORDER BY name'));
});

router.post('/users', adminOnly, async (req, res) => {
  const email = clip(req.body.email, 190).toLowerCase();
  const name = clip(req.body.name, 120);
  if (!name || !isEmail(email)) throw new HttpError(400, 'Enter a name and a valid email');
  if (!['admin', 'editor', 'sales'].includes(req.body.role)) throw new HttpError(400, 'Choose a role');
  checkPasswordStrength(req.body.password);
  const userId = await insert('users', { name, email, role: req.body.role, password_hash: await hashPassword(req.body.password) });
  res.status(201).json({ id: userId });
});

const endSessions = (userId) => query(
  'UPDATE sessions SET revoked_at = UTC_TIMESTAMP() WHERE user_id = ? AND revoked_at IS NULL', [userId]);

router.patch('/users/:id', adminOnly, async (req, res) => {
  const user = await one('SELECT * FROM users WHERE id = ?', [id(req)]);
  if (!user) throw new HttpError(404, 'Not found');
  const changes = {};
  if (['admin', 'editor', 'sales'].includes(req.body.role)) changes.role = req.body.role;
  if ('active' in req.body) changes.active = req.body.active ? 1 : 0;
  if (user.id === req.user.id && (changes.active === 0 || (changes.role && changes.role !== 'admin'))) {
    throw new HttpError(400, 'You cannot remove your own admin access');
  }
  if (req.body.password) {
    checkPasswordStrength(req.body.password);
    changes.password_hash = await hashPassword(req.body.password);
  }
  if (req.body.reset2fa) Object.assign(changes, { totp_enabled: 0, totp_secret: null, totp_last_step: null });
  await update('users', user.id, changes);
  // Access removal takes effect on the user's next request (SLA: within 1 hour).
  if (changes.active === 0 || changes.password_hash || req.body.reset2fa || req.body.signOut) await endSessions(user.id);
  res.json({ ok: true });
});

/* ---------- Security ---------- */

router.get('/security', adminOnly, async (req, res) => {
  const [settings, logins, access, blocked, backups, consents, messages] = await Promise.all([
    getSetting('security', {}),
    query('SELECT * FROM login_history ORDER BY id DESC LIMIT 100'),
    query(`SELECT a.*, u.name AS user FROM access_logs a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT 100`),
    query('SELECT * FROM blocked_ips ORDER BY id DESC'),
    query('SELECT * FROM backups ORDER BY id DESC LIMIT 40'),
    query('SELECT id, visitor_id, analytics, marketing, functional, policy_version, created_at FROM consent_log ORDER BY id DESC LIMIT 100'),
    query("SELECT id, channel, recipient, subject, status, error, created_at FROM notifications WHERE status <> 'sent' ORDER BY id DESC LIMIT 50"),
  ]);
  res.json({
    settings: { ...securityDefaults, ...settings }, logins, access, blocked, backups, consents, messages, ip: req.ip,
  });
});

router.put('/security', adminOnly, async (req, res) => {
  const range = (value, min, max, fallback) => Math.min(max, Math.max(min, Math.trunc(Number(value)) || fallback));
  await setSetting('security', {
    maxAttempts: range(req.body.maxAttempts, 3, 10, 5),
    lockMinutes: range(req.body.lockMinutes, 5, 1440, 15),
    sessionDays: range(req.body.sessionDays, 1, 30, 7),
  });
  res.json({ ok: true });
});

router.post('/blocked-ips', adminOnly, async (req, res) => {
  const ip = clip(req.body.ip, 64);
  if (!isIP(ip)) throw new HttpError(400, 'Enter a valid IP address');
  if (ip === req.ip) throw new HttpError(400, 'That is your own address');
  await insert('blocked_ips', { ip, reason: clip(req.body.reason, 200) });
  resetBlockedCache();
  res.status(201).json({ ok: true });
});

router.delete('/blocked-ips/:id', adminOnly, async (req, res) => {
  await query('DELETE FROM blocked_ips WHERE id = ?', [id(req)]);
  resetBlockedCache();
  res.json({ ok: true });
});

router.post('/backups', adminOnly, async (req, res) => res.json(await runBackup()));

router.get('/backups/:id', adminOnly, async (req, res) => {
  const row = await one("SELECT filename FROM backups WHERE id = ? AND status = 'ok'", [id(req)]);
  if (!row) throw new HttpError(404, 'Not found');
  res.download(path.join(config.backupDir, path.basename(row.filename)));
});

/* ---------- Settings ---------- */

router.get('/settings', adminOnly, async (req, res) => {
  const [site, estimator, profile, status] = await Promise.all([
    getSetting('site', {}), getSetting('estimator', {}), getSetting('companyProfile'), integrationStatus(),
  ]);
  res.json({ site, estimator, hasProfile: Boolean(profile), status: { ...status, ...(await channels()) } });
});

router.put('/settings/site', adminOnly, async (req, res) => {
  const site = { ...(await getSetting('site', {})) };
  for (const key of PUBLIC_SITE_KEYS) {
    if (!(key in req.body)) continue;
    if (key === 'socials') {
      site.socials = Object.fromEntries(Object.entries(req.body.socials || {})
        .filter(([, v]) => /^https:\/\//.test(v)).map(([k, v]) => [clip(k, 30), clip(v, 300)]));
    } else {
      const value = clip(req.body[key], 300);
      if (value && /Url$/.test(key) && !/^https:\/\//.test(value)) throw new HttpError(400, `${key} must start with https://`);
      site[key] = value;
    }
  }
  for (const key of ['gtmId', 'clarityId', 'tawkId', 'crispId']) {
    if (site[key] && !/^[\w\-/]+$/.test(site[key])) throw new HttpError(400, `${key} contains unexpected characters`);
  }
  await setSetting('site', site);
  res.json({ ok: true });
});

router.put('/settings/estimator', adminOnly, async (req, res) => {
  const numbers = (object) => Object.fromEntries(Object.entries(object || {})
    .map(([k, v]) => [clip(k, 60), Number(v)]).filter(([k, v]) => k && v > 0));
  const value = {
    enabled: Boolean(req.body.enabled),
    approved: Boolean(req.body.approved),
    spreadPercent: Math.min(40, Math.max(0, Number(req.body.spreadPercent) || 0)),
    perSquareMetre: numbers(req.body.perSquareMetre),
    typeFactor: numbers(req.body.typeFactor),
  };
  await setSetting('estimator', value);
  res.json({ ok: true });
});

router.post('/settings/company-profile', adminOnly, upload.single('file'), async (req, res) => {
  if (!req.file || req.file.buffer.subarray(0, 4).toString() !== '%PDF') throw new HttpError(400, 'Upload a PDF file');
  await mkdir(config.privateDir, { recursive: true });
  const name = `company-profile-${token(8)}.pdf`;
  await writeFile(path.join(config.privateDir, name), req.file.buffer);
  await setSetting('companyProfile', name);
  res.json({ ok: true });
});

export default router;

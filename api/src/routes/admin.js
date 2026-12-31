import { mkdir, writeFile } from 'node:fs/promises';
import { isIP } from 'node:net';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { Router } from 'express';
import multer from 'multer';
import { config } from '../config.js';
import { getSetting, insert, one, query, setSetting, update } from '../db.js';
import { requireAuth, requireRole, resetBlockedCache } from '../middleware.js';
import { resources } from '../resources.js';
import { buildRecord } from '../lib/content.js';
import { cleanTheme, getTheme, THEME } from '../lib/cmsConfig.js';
import { LEAD_STAGES } from '../lib/rules.js';
import { clip, formatEAT, HttpError, isEmail, sqlDate, token } from '../lib/util.js';
import { runBackup } from '../services/backup.js';
import { deleteMedia, INCOMING, KINDS, saveImageBuffer, saveUpload } from '../services/files.js';
import { CAPTCHA_PROVIDERS, integrationStatus, refreshAnalytics } from '../services/integrations.js';
import { announce } from '../services/indexnow.js';
import { readMetrics, refreshMetrics } from '../services/metrics.js';
import { alertTeam, channels, notify } from '../services/notify.js';
import { checkPasswordStrength, hashPassword, securityDefaults, setupLink } from './auth.js';
import { emailConfigured, sendMail } from '../services/mailer.js';
import blogAdmin from './blogAdmin.js';
import pageBuilder from './pageBuilder.js';
import profile from './profile.js';
import studio from './studio.js';
import cms from './cms.js';
import serverAdmin from './serverAdmin.js';
import { emailReportPdf, monthlyReport, reportText } from '../services/report.js';
import { reportPdf } from '../services/reportPdf.js';
import marketing from './marketing.js';
import consentAdmin from './consentAdmin.js';
import { PUBLIC_SITE_KEYS } from './public.js';
import runtimeSettings from './runtimeSettings.js';
import { viewGroup } from '../services/runtime.js';
import alerts from './alerts.js';
import systemSummary from './systemSummary.js';
import { alert } from '../services/alerts.js';

const router = Router();
router.use(requireAuth);

// Every saved change to settings, the CMS blocks, security, blocked IPs and the server becomes a notification once it succeeds.
const WATCHED = [
  [/^\/settings\/([\w-]+)/, 'settings_changed', (m) => `${m[1].replace(/-/g, ' ')} settings`],
  [/^\/security$/, 'settings_changed', () => 'security settings'],
  [/^\/blocked-ips/, 'settings_changed', () => 'blocked IP addresses'],
  [/^\/cms\/([\w-]+)/, 'content_updated', (m) => `website ${m[1].replace(/-/g, ' ')}`],
  [/^\/server\/(backup|restart-api|services|housekeeping|cache)/, 'system', (m) => `server: ${m[1].replace(/-/g, ' ')}`],
  [/^\/backups$/, 'system', () => 'a backup'],
];
router.use((req, res, next) => {
  if (req.method === 'GET' || /\/(test|verify|check)$/.test(req.path)) return next();
  const hit = WATCHED.map(([re, type, what]) => [req.path.match(re), type, what]).find(([m]) => m);
  if (hit) {
    res.on('finish', () => {
      if (res.statusCode >= 400 || !req.user) return;
      const [m, type, what] = hit;
      const verb = type === 'system' ? 'ran' : req.method === 'DELETE' ? 'removed from' : 'changed';
      alert(type, { title: `${req.user.name} ${verb} ${what(m)}`, body: `${req.method} ${req.originalUrl.replace(/\?.*/, '')}`, link: type === 'system' ? '/admin/server' : type === 'content_updated' ? '/admin/home-page' : req.path.startsWith('/security') || req.path.startsWith('/blocked') ? '/admin/security' : '/admin/settings', actor: req.user, req, meta: { By: req.user.name, Address: req.originalUrl.replace(/\?.*/, '') } });
    });
  }
  next();
});
router.use('/alerts', alerts);
router.use('/system-summary', requireRole(), systemSummary);
router.use('/marketing', marketing);
router.use('/consent', consentAdmin);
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
router.get('/report/pdf', requireRole('sales', 'editor'), async (req, res) => {
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(req.query.month || '') ? req.query.month : new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 7);
  const pdf = await reportPdf(month);
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="pawil-website-report-${month}.pdf"`, 'Cache-Control': 'no-store' }).send(pdf);
});
router.post('/report/email', requireRole('sales', 'editor'), async (req, res) => {
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(req.body.month || '') ? req.body.month : new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 7);
  await alertTeam(`Website report: ${month}`, reportText(await monthlyReport(month)));
  await emailReportPdf(month).catch((e) => { if (e.constructor.name !== 'NotConfigured') throw e; }); // without SMTP the text alert is queued as before
  res.json({ ok: true });
});
router.use('/settings', runtimeSettings);

const adminOnly = requireRole();
const sales = requireRole('sales');
const editor = requireRole('editor');
// Editors can look at enquiries, bookings and sign-ups; only sales staff and admins change them.
const view = requireRole('sales', 'editor');
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 12 * 1024 * 1024, files: 1 } });
const id = (req) => Number.parseInt(req.params.id, 10) || 0;

/* ---------- Overview ---------- */

router.get('/overview', async (req, res) => {
  const data = { channels: channels() };
  {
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
  // Everyone signed in (admins, editors and sales) sees the same figures; only admins change settings.
  data.content = await one(`SELECT
    (SELECT COUNT(*) FROM projects WHERE status = 'published') AS projects,
    (SELECT COUNT(*) FROM posts WHERE status = 'published') AS posts,
    (SELECT COUNT(*) FROM services WHERE status = 'published') AS services`);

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

// Projects sit at the top level of the website: /olympic-energy-office.
const urlPrefix = { posts: '/blog/', services: '/services/', projects: '/', locations: '/locations/', industries: '/industries/', pages: '/p/', downloads: '/downloads/' };
const LISTS = { posts: '/blog', projects: '/projects', downloads: '/downloads', services: '/services' };
// Search engines that support IndexNow hear about a published page at once.
const tellSearchEngines = (name, record) => {
  if (record.status === 'published' && urlPrefix[name] && !record.noindex) announce([`${urlPrefix[name]}${record.slug}`, LISTS[name], '/sitemap.xml']);
};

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

// Dashboard notification for a content change. A blog post going live (or being scheduled) gets its own kind.
async function contentAlert(req, name, resource, action, record, recordId, before = null) {
  // Stored times are UTC; a "YYYY-MM-DD HH:MM:SS" string is read as UTC too.
  const when = (v) => (v instanceof Date ? v : new Date(/[zZ]$|[+-]\d\d:?\d\d$/.test(String(v)) ? String(v) : `${String(v).replace(' ', 'T')}Z`));
  const kind = String(resource.label || name).replace(/s$/, '').toLowerCase();
  const title = record?.[resource.titleField || 'title'] || record?.name || record?.question || `#${recordId}`;
  const link = action === 'deleted' ? `/admin/content/${name}` : `/admin/content/${name}/${recordId}`;
  const meta = { Type: resource.label || name, Status: record?.status, 'Publish date': record?.publish_at ? formatEAT(when(record.publish_at)) : undefined, By: req.user.name };
  if (name === 'posts' && action !== 'deleted' && record.status === 'published' && (!before || before.status !== 'published' || String(before.publish_at) !== String(record.publish_at))) {
    const later = record.publish_at && when(record.publish_at) > new Date();
    return alert(later ? 'blog_scheduled' : 'post_published', {
      title: later ? `Blog post scheduled: ${title}` : `Blog post published: ${title}`,
      body: later ? `${req.user.name} scheduled it for ${formatEAT(when(record.publish_at))}.` : `${req.user.name} published it on the website.`,
      link, meta, actor: req.user, req,
    });
  }
  return alert(`content_${action === 'added' ? 'created' : action}`, { title: `${resource.label || name}: ${title} ${action}`, body: `${req.user.name} ${action} this ${kind}.`, link, meta, actor: req.user, req });
}

router.post('/content/:resource', async (req, res) => {
  const { name, resource } = resourceFor(req);
  const record = buildRecord(resource, req.body);
  const newId = await insert(name, record);
  await revise(req, name, newId, 'create', record);
  tellSearchEngines(name, record);
  await contentAlert(req, name, resource, 'added', record, newId);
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
  tellSearchEngines(name, record);
  await contentAlert(req, name, resource, 'updated', record, current.id, current);
  res.json({ id: current.id });
});

router.delete('/content/:resource/:id', async (req, res) => {
  const { name, resource } = resourceFor(req);
  const current = await one('SELECT * FROM ?? WHERE id = ?', [name, id(req)]);
  if (!current) throw new HttpError(404, 'Not found');
  await revise(req, name, current.id, 'delete', current);
  await contentAlert(req, name, resource, 'deleted', current, current.id);
  await query('DELETE FROM ?? WHERE id = ?', [name, current.id]);
  // Do not leave 301s pointing at a page that no longer exists.
  if (urlPrefix[name]) await query('DELETE FROM redirects WHERE to_path = ?', [`${urlPrefix[name]}${current.slug}`]);
  res.json({ ok: true });
});

/* ---------- Media ---------- */

router.get('/media', editor, async (req, res) => {
  res.json(await query("SELECT * FROM media WHERE kind = 'image' ORDER BY id DESC LIMIT 300"));
});

router.post('/media', editor, upload.single('file'), async (req, res) => {
  const alt = clip(req.body.alt, 300);
  if (!alt) throw new HttpError(400, 'Add a description (alt text) for the image', { alt: 'Required' });
  if (!req.file) throw new HttpError(400, 'Choose an image');
  // Re-encoding strips metadata (including GPS) and rejects anything that is not an image.
  const saved = await saveImageBuffer(req.file.buffer, req.file.originalname, alt, req.user.id, { large: req.body.large === '1' });
  res.status(201).json(saved);
});

/* ---------- File manager: pictures, videos, PDFs and documents ---------- */

// Large files are written to disk as they arrive, never held in memory.
const bigUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, done) => mkdir(INCOMING(), { recursive: true }).then(() => done(null, INCOMING()), done),
    filename: (req, file, done) => done(null, `${Date.now()}-${token(6)}`),
  }),
  limits: { fileSize: 300 * 1024 * 1024, files: 1 },
});

router.get('/files', editor, async (req, res) => {
  const where = ['1 = 1'];
  const params = [];
  if (KINDS.includes(req.query.kind)) { where.push('kind = ?'); params.push(req.query.kind); }
  if (req.query.q) { where.push('(alt LIKE ? OR title LIKE ? OR caption LIKE ? OR filename LIKE ?)'); const like = `%${clip(req.query.q, 80).replace(/[\\%_]/g, '\\$&')}%`; params.push(like, like, like, like); }
  const [items, counts, total] = await Promise.all([
    query(`SELECT m.*, u.name AS uploader FROM media m LEFT JOIN users u ON u.id = m.uploaded_by WHERE ${where.join(' AND ')} ORDER BY m.id DESC LIMIT 500`, params),
    query('SELECT kind, COUNT(*) AS total, SUM(size) AS bytes FROM media GROUP BY kind'),
    one('SELECT COUNT(*) AS total, SUM(size) AS bytes FROM media'),
  ]);
  res.json({ items, counts, total });
});

router.post('/files', editor, bigUpload.single('file'), async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Choose a file');
  res.status(201).json(await saveUpload(req.file, { alt: req.body.alt, userId: req.user.id, large: req.body.large === '1' }));
});

router.get('/files/:id', editor, async (req, res) => {
  const row = await one('SELECT * FROM media WHERE id = ?', [id(req)]);
  if (!row) throw new HttpError(404, 'Not found');
  res.json(row);
});

router.patch('/files/:id', editor, async (req, res) => {
  const alt = clip(req.body.alt, 300);
  if (!alt) throw new HttpError(400, 'Add a description');
  const patch = { alt };
  if ('title' in req.body) patch.title = clip(req.body.title, 200);
  if ('caption' in req.body) patch.caption = clip(req.body.caption, 300);
  if ('description' in req.body) patch.description = clip(req.body.description, 1000);
  await update('media', id(req), patch);
  res.json({ ok: true, ...patch });
});

router.delete('/files/:id', editor, async (req, res) => {
  const row = await one('SELECT * FROM media WHERE id = ?', [id(req)]);
  if (!row) throw new HttpError(404, 'Not found');
  await deleteMedia(row);
  res.json({ ok: true });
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

router.get('/leads', view, async (req, res) => {
  const { where, params } = leadFilters(req);
  res.json(await query(`SELECT l.*, u.name AS owner FROM leads l LEFT JOIN users u ON u.id = l.assigned_to
    WHERE ${where} ORDER BY l.id DESC LIMIT 500`, params));
});

router.get('/leads/export.xlsx', view, async (req, res) => {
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

router.get('/leads/:id', view, async (req, res) => {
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

router.get('/leads/:id/attachment', view, async (req, res) => {
  const lead = await one('SELECT ref, attachment FROM leads WHERE id = ?', [id(req)]);
  if (!lead?.attachment) throw new HttpError(404, 'No attachment');
  res.download(path.join(config.privateDir, path.basename(lead.attachment)), `${lead.ref}${path.extname(lead.attachment)}`);
});

router.get('/bookings', view, async (req, res) => {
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

router.get('/subscribers', view, async (req, res) => {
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

router.get('/metrics', requireRole('editor', 'sales'), async (req, res) => {
  res.json(await readMetrics(Number(req.query.days) || 28));
});

router.post('/metrics/refresh', adminOnly, async (req, res) => {
  res.json({ errors: await refreshMetrics({ force: true }) });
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
  res.json(await query('SELECT id, name, email, username, role, active, totp_enabled, setup_pending, created_at FROM users ORDER BY name'));
});

router.post('/users', adminOnly, async (req, res) => {
  const email = clip(req.body.email, 190).toLowerCase();
  const name = clip(req.body.name, 120);
  if (!name || !isEmail(email)) throw new HttpError(400, 'Enter a name and a valid email');
  if (!['admin', 'editor', 'sales'].includes(req.body.role)) throw new HttpError(400, 'Choose a role');
  checkPasswordStrength(req.body.password);
  const userId = await insert('users', { name, email, role: req.body.role, password_hash: await hashPassword(req.body.password) });
  await alert('user_invited', { title: `${name} was added as ${req.body.role}`, body: `${req.user.name} created the account with a temporary password.`, link: '/admin/users', meta: { Name: name, Email: email, Role: req.body.role, By: req.user.name }, actor: req.user, req });
  res.status(201).json({ id: userId });
});

// Adds a person without a password: they get a setup link (emailed when email is set up, and shown here to copy into
// WhatsApp) and choose their username, password and 2FA themselves on the setup page.
async function sendSetup(user) {
  const link = setupLink(user);
  let emailed = false;
  if (await emailConfigured()) {
    emailed = await sendMail({
      to: user.email,
      subject: 'Set up your Pawil Ventures dashboard account',
      text: `Hello ${user.name},\n\nYou have been given ${user.role === 'admin' ? 'an admin' : `an ${user.role}`} account on the Pawil Ventures dashboard. `
        + 'Open this link to choose your username and password and to turn on two-step sign-in. It works once and expires in 72 hours.\n\n'
        + `${link}\n\nIf you were not expecting this, ignore this email.`,
    }).then(() => true).catch((error) => { console.error('setup email', error.message); return false; });
  }
  return { link, emailed };
}

router.post('/users/invite', adminOnly, async (req, res) => {
  const email = clip(req.body.email, 190).toLowerCase();
  const name = clip(req.body.name, 120) || email.split('@')[0];
  if (!isEmail(email)) throw new HttpError(400, 'Enter a valid email', { email: 'Not valid' });
  if (!['admin', 'editor', 'sales'].includes(req.body.role)) throw new HttpError(400, 'Choose a role');
  const userId = await insert('users', { name, email, role: req.body.role, password_hash: await hashPassword(token(32)), setup_pending: 1 });
  await alert('user_invited', { title: `${name} was invited as ${req.body.role}`, body: `${req.user.name} sent a setup link. The account works once they finish setting it up.`, link: '/admin/users', meta: { Name: name, Email: email, Role: req.body.role, By: req.user.name }, actor: req.user, req });
  res.status(201).json({ id: userId, ...(await sendSetup(await one('SELECT * FROM users WHERE id = ?', [userId]))) });
});

// A fresh link: for a lost link, or to make someone set up again. Their password and 2FA are cleared and they are signed out.
router.post('/users/:id/setup-link', adminOnly, async (req, res) => {
  const user = await one('SELECT * FROM users WHERE id = ?', [id(req)]);
  if (!user) throw new HttpError(404, 'Not found');
  if (user.id === req.user.id) throw new HttpError(400, 'Use My profile to change your own password');
  await update('users', user.id, { password_hash: await hashPassword(token(32)), setup_pending: 1, totp_enabled: 0, totp_secret: null, totp_last_step: null, recovery_codes: null });
  await endSessions(user.id);
  await alert('user_changed', { title: `${user.name} must set up their account again`, body: `${req.user.name} made a new setup link. Their password and 2FA were cleared and they were signed out.`, link: '/admin/users', meta: { Account: user.email, By: req.user.name }, actor: req.user, req });
  res.json(await sendSetup(await one('SELECT * FROM users WHERE id = ?', [user.id])));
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
  const what = [
    changes.role && changes.role !== user.role && `role changed from ${user.role} to ${changes.role}`,
    'active' in changes && Number(user.active) !== changes.active && (changes.active ? 'account turned on' : 'account turned off'),
    changes.password_hash && 'password set by the admin',
    req.body.reset2fa && '2FA reset',
    req.body.signOut && 'signed out everywhere',
  ].filter(Boolean);
  if (what.length) {
    await alert(changes.password_hash ? 'password_changed' : 'user_changed', { title: `${user.name}: ${what[0]}`, body: `${req.user.name}: ${what.join(', ')}.`, link: '/admin/users', meta: { Account: user.email, Changes: what.join(', '), By: req.user.name }, actor: req.user, req });
  }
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
  const [site, estimator, profile, status, theme, integrations] = await Promise.all([
    getSetting('site', {}), getSetting('estimator', {}), getSetting('companyProfile'), integrationStatus(), getTheme(), viewGroup('integrations'),
  ]);
  res.json({ site, estimator, theme, themeDefaults: THEME, hasProfile: Boolean(profile), integrations, status: { ...status, ...(await channels()) } });
});

router.put('/settings/theme', adminOnly, async (req, res) => {
  await setSetting('theme', cleanTheme(req.body));
  res.json({ ok: true });
});

router.put('/settings/site', adminOnly, async (req, res) => {
  const site = { ...(await getSetting('site', {})) };
  for (const key of PUBLIC_SITE_KEYS) {
    if (!(key in req.body)) continue;
    if (key === 'socials') {
      site.socials = Object.fromEntries(Object.entries(req.body.socials || {})
        .filter(([, v]) => /^https:\/\//.test(v)).map(([k, v]) => [clip(k, 30), clip(v, 300)]));
    } else if (key === 'mapEmbedUrl') {
      // The whole <iframe> code from Google Maps > Share > Embed a map may be pasted: keep only its address.
      const raw = String(req.body[key] || '').trim();
      const value = (raw.match(/src="([^"]+)"/)?.[1] || raw).replace(/&amp;/g, '&').slice(0, 1500);
      if (value && !/^https:\/\/www\.google\.com\/maps\/embed\?pb=[\w!.%:*-]+(&[\w=.%-]*)*$/.test(value)) throw new HttpError(400, 'Map: paste the embed code from Google Maps > Share > Embed a map');
      site[key] = value;
    } else if (key === 'captchaProvider') {
      site[key] = CAPTCHA_PROVIDERS.includes(req.body[key]) ? req.body[key] : 'turnstile';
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
  await mkdir(path.join(config.uploadDir, 'files'), { recursive: true });
  const name = `company-profile-${token(8)}.pdf`;
  await writeFile(path.join(config.uploadDir, 'files', name), req.file.buffer);
  const file = `/uploads/files/${name}`;
  await setSetting('companyProfile', name);
  const existing = await one('SELECT id FROM downloads WHERE slug = ?', ['company-profile']);
  const row = {
    slug: 'company-profile', title: 'Pawil Ventures Company Profile',
    excerpt: 'Who we are, our mission and values, the industries we serve, our seven services, recent projects and our partners.',
    file, category: 'Company', status: 'published', publish_at: sqlDate(),
    seo_title: 'Company Profile (PDF) | Pawil Ventures',
    seo_description: 'Read or download the Pawil Ventures Limited company profile: services, projects, mission and partners. Construction and waterproofing in Kenya.',
  };
  if (existing) await update('downloads', existing.id, row);
  else await insert('downloads', { ...row, sort_order: 1 });
  res.json({ ok: true });
});

export default router;

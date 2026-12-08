// Dashboard notifications for the signed-in person: /api/admin/alerts. Each person sees, reads and deletes their own.
import { Router } from 'express';
import { one, query } from '../db.js';
import { HttpError, sqlDate } from '../lib/util.js';
import { ALERT_TYPES } from '../services/alerts.js';

const router = Router();
const PAGE = 25;
const shape = (row) => {
  let meta = null;
  try { meta = row.meta ? JSON.parse(row.meta) : null; } catch { /* stored as text */ }
  const [group, icon, label] = ALERT_TYPES[row.type] || ALERT_TYPES.system;
  return { id: Number(row.id), type: row.type, group, icon, label, title: row.title, body: row.body, link: row.link, meta, actor: row.actor, ip: row.ip, read: Boolean(row.read_at), read_at: row.read_at, created_at: row.created_at };
};
const unreadCount = async (userId) => Number((await one('SELECT COUNT(*) AS n FROM admin_alerts WHERE user_id = ? AND read_at IS NULL', [userId])).n);

// The kinds of notification, for the filters.
router.get('/types', (req, res) => res.json(Object.entries(ALERT_TYPES).map(([type, [group, icon, label]]) => ({ type, group, icon, label }))));

// For the bell and the toasts: the newest few, and anything newer than `after` (an id).
router.get('/poll', async (req, res) => {
  const after = Math.max(0, Number(req.query.after) || 0);
  const rows = after
    ? await query('SELECT * FROM admin_alerts WHERE user_id = ? AND id > ? ORDER BY id DESC LIMIT 20', [req.user.id, after])
    : await query('SELECT * FROM admin_alerts WHERE user_id = ? ORDER BY id DESC LIMIT 8', [req.user.id]);
  const latest = await one('SELECT MAX(id) AS id FROM admin_alerts WHERE user_id = ?', [req.user.id]);
  res.json({ items: rows.map(shape), unread: await unreadCount(req.user.id), latest: Number(latest?.id || 0) });
});

// The full list, with filters: ?status=unread|read&group=security&type=login&q=text&page=1
router.get('/', async (req, res) => {
  const where = ['user_id = ?'];
  const params = [req.user.id];
  if (req.query.status === 'unread') where.push('read_at IS NULL');
  if (req.query.status === 'read') where.push('read_at IS NOT NULL');
  if (req.query.type && ALERT_TYPES[req.query.type]) { where.push('type = ?'); params.push(req.query.type); }
  else if (req.query.group) {
    const types = Object.entries(ALERT_TYPES).filter(([, [group]]) => group === req.query.group).map(([type]) => type);
    if (types.length) { where.push(`type IN (${types.map(() => '?').join(',')})`); params.push(...types); }
  }
  if (req.query.q) { where.push('(title LIKE ? OR body LIKE ? OR actor LIKE ?)'); const like = `%${String(req.query.q).slice(0, 80)}%`; params.push(like, like, like); }
  const page = Math.max(1, Number(req.query.page) || 1);
  const sql = where.join(' AND ');
  const [rows, total] = await Promise.all([
    query(`SELECT * FROM admin_alerts WHERE ${sql} ORDER BY id DESC LIMIT ${PAGE} OFFSET ${(page - 1) * PAGE}`, params),
    one(`SELECT COUNT(*) AS n FROM admin_alerts WHERE ${sql}`, params),
  ]);
  res.json({ items: rows.map(shape), total: Number(total.n), page, pages: Math.max(1, Math.ceil(Number(total.n) / PAGE)), unread: await unreadCount(req.user.id) });
});

// Mark everything read (or unread): { read: true|false }
router.post('/read-all', async (req, res) => {
  if (req.body.read === false) await query('UPDATE admin_alerts SET read_at = NULL WHERE user_id = ?', [req.user.id]);
  else await query('UPDATE admin_alerts SET read_at = ? WHERE user_id = ? AND read_at IS NULL', [sqlDate(new Date()), req.user.id]);
  res.json({ unread: await unreadCount(req.user.id) });
});

// Several at once: { ids: [...], read: true|false } or { ids: [...], remove: true }
router.post('/bulk', async (req, res) => {
  const ids = (Array.isArray(req.body.ids) ? req.body.ids : []).map(Number).filter(Number.isInteger).slice(0, 200);
  if (ids.length) {
    const list = ids.map(() => '?').join(',');
    if (req.body.remove) await query(`DELETE FROM admin_alerts WHERE user_id = ? AND id IN (${list})`, [req.user.id, ...ids]);
    else await query(`UPDATE admin_alerts SET read_at = ? WHERE user_id = ? AND id IN (${list})`, [req.body.read === false ? null : sqlDate(new Date()), req.user.id, ...ids]);
  }
  res.json({ unread: await unreadCount(req.user.id) });
});

// One notification, with the ones before and after it. Opening it marks it read.
router.get('/:id', async (req, res) => {
  const row = await one('SELECT * FROM admin_alerts WHERE id = ? AND user_id = ?', [Number(req.params.id), req.user.id]);
  if (!row) throw new HttpError(404, 'That notification was not found. It may have been deleted.');
  if (!row.read_at) await query('UPDATE admin_alerts SET read_at = ? WHERE id = ?', [sqlDate(new Date()), row.id]);
  const [newer, older] = await Promise.all([
    one('SELECT id FROM admin_alerts WHERE user_id = ? AND id > ? ORDER BY id ASC LIMIT 1', [req.user.id, row.id]),
    one('SELECT id FROM admin_alerts WHERE user_id = ? AND id < ? ORDER BY id DESC LIMIT 1', [req.user.id, row.id]),
  ]);
  res.json({ item: shape({ ...row, read_at: row.read_at || new Date() }), newer: newer?.id ? Number(newer.id) : null, older: older?.id ? Number(older.id) : null, unread: await unreadCount(req.user.id) });
});

router.post('/:id/read', async (req, res) => {
  await query('UPDATE admin_alerts SET read_at = ? WHERE id = ? AND user_id = ?', [req.body.read === false ? null : sqlDate(new Date()), Number(req.params.id), req.user.id]);
  res.json({ unread: await unreadCount(req.user.id) });
});

router.delete('/:id', async (req, res) => {
  await query('DELETE FROM admin_alerts WHERE id = ? AND user_id = ?', [Number(req.params.id), req.user.id]);
  res.json({ unread: await unreadCount(req.user.id) });
});

export default router;

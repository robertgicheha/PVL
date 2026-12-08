// The admin's dashboard panels below the website metrics: website health, security, the latest server log lines,
// and a two-week calendar of visits, follow-ups and blog posts. GET /api/admin/system-summary (admins only).
import os from 'node:os';
import { Router } from 'express';
import { getSetting, one, query } from '../db.js';
import { recentLogs } from '../lib/logbuf.js';
import { sqlDate } from '../lib/util.js';

const router = Router();
const ago = (hours) => sqlDate(new Date(Date.now() - hours * 3600000));
const ahead = (days) => sqlDate(new Date(Date.now() + days * 86400000));
const n = (row, key = 'n') => Number(row?.[key] || 0);

router.get('/', async (req, res) => {
  const now = sqlDate(new Date());
  const [checks, lastCheck, queue, blogFailed, backup, signIns, failed, locked, blocked, no2fa, pending, logins, visits, followUps, posts, plan, security] = await Promise.all([
    one('SELECT COUNT(*) AS checks, COALESCE(SUM(ok), 0) AS ok, COALESCE(AVG(ms), 0) AS ms FROM uptime_checks WHERE at >= ?', [ago(24)]),
    one('SELECT at, ok, ms, status FROM uptime_checks ORDER BY id DESC LIMIT 1'),
    one("SELECT COALESCE(SUM(status = 'queued'), 0) AS queued, COALESCE(SUM(status = 'failed'), 0) AS failed FROM notifications"),
    one("SELECT COUNT(*) AS n FROM blog_plan WHERE status = 'failed'"),
    one('SELECT created_at, status FROM backups ORDER BY id DESC LIMIT 1').catch(() => null),
    one('SELECT COUNT(*) AS n FROM login_history WHERE success = 1 AND created_at >= ?', [ago(24)]),
    one('SELECT COUNT(*) AS n FROM login_history WHERE success = 0 AND created_at >= ?', [ago(24)]),
    one('SELECT COUNT(*) AS n FROM users WHERE locked_until IS NOT NULL AND locked_until > ?', [now]),
    one('SELECT COUNT(*) AS n FROM blocked_ips'),
    one('SELECT COUNT(*) AS n FROM users WHERE active = 1 AND setup_pending = 0 AND totp_enabled = 0'),
    one('SELECT COUNT(*) AS n FROM users WHERE active = 1 AND setup_pending = 1'),
    query('SELECT email, success, reason, ip, created_at FROM login_history ORDER BY id DESC LIMIT 6'),
    query("SELECT b.id, b.kind, b.slot, b.lead_id, l.name FROM bookings b LEFT JOIN leads l ON l.id = b.lead_id WHERE b.slot >= ? AND b.slot < ? AND b.status <> 'cancelled' ORDER BY b.slot LIMIT 20", [now, ahead(14)]).catch(() => []),
    query('SELECT id, name, ref, follow_up_at FROM leads WHERE follow_up_at IS NOT NULL AND follow_up_at < ? ORDER BY follow_up_at LIMIT 20', [ahead(14)]).catch(() => []),
    query("SELECT id, title, publish_at FROM posts WHERE status = 'published' AND publish_at > ? AND publish_at < ? ORDER BY publish_at LIMIT 20", [now, ahead(14)]),
    query("SELECT id, title, slot_at, status FROM blog_plan WHERE slot_at >= ? AND slot_at < ? AND status IN ('planned','generating','ready','needs_topic','failed') ORDER BY slot_at LIMIT 20", [now, ahead(14)]),
    getSetting('security', {}),
  ]);
  const logs = recentLogs(8);
  const uptime = n(checks, 'checks') ? Math.round((n(checks, 'ok') / n(checks, 'checks')) * 1000) / 10 : null;
  const memory = { total: os.totalmem(), free: os.freemem() };
  const problems = [
    uptime !== null && uptime < 99 && `The website answered ${uptime}% of checks in the last 24 hours`,
    lastCheck && !lastCheck.ok && 'The last check of the website failed',
    n(queue, 'failed') && `${n(queue, 'failed')} email or WhatsApp message${n(queue, 'failed') > 1 ? 's' : ''} could not be sent`,
    n(blogFailed) && `${n(blogFailed)} scheduled blog post${n(blogFailed) > 1 ? 's' : ''} failed`,
    (!backup || Date.now() - new Date(backup.created_at) > 8 * 86400000) && 'No backup in the last week',
    memory.free / memory.total < 0.08 && 'The server is low on memory',
  ].filter(Boolean);
  const day = (value) => new Date(value).toISOString();
  const calendar = [
    ...visits.map((b) => ({ kind: 'visit', at: day(b.slot), title: `${String(b.kind || 'visit').replace('_', ' ')}: ${b.name || 'client'}`, to: `/admin/leads?id=${b.lead_id}` })),
    ...followUps.map((f) => ({ kind: 'follow-up', at: day(f.follow_up_at), title: `Follow up ${f.name} (${f.ref})`, to: `/admin/leads?id=${f.id}`, due: new Date(f.follow_up_at) <= new Date() })),
    ...posts.map((p) => ({ kind: 'post', at: day(p.publish_at), title: p.title, to: `/admin/content/posts/${p.id}` })),
    ...plan.filter((p) => p.title || p.status === 'needs_topic').map((p) => ({ kind: 'planned post', at: day(p.slot_at), title: p.title || 'Topic needed', to: '/admin/blog-scheduler', status: p.status })),
  ].sort((a, b) => a.at.localeCompare(b.at)).slice(0, 14);
  res.json({
    health: {
      status: problems.length ? 'attention' : 'good', problems, uptime, avgMs: Math.round(Number(checks?.ms || 0)), lastCheck,
      apiUptime: Math.round(process.uptime()), node: process.version, rss: process.memoryUsage().rss, memory,
      queue: { queued: n(queue, 'queued'), failed: n(queue, 'failed') }, blogFailed: n(blogFailed), lastBackup: backup,
    },
    security: {
      signIns: n(signIns), failed: n(failed), locked: n(locked), blocked: n(blocked), no2fa: n(no2fa), pending: n(pending), logins,
      maxAttempts: security.maxAttempts || 5,
    },
    logs: { items: logs, errors: logs.filter((l) => l.level === 'error').length },
    calendar,
  });
});

export default router;

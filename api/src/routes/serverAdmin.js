// Dashboard API for looking after the server the website runs on. Admin only.
// There is deliberately no way to run arbitrary commands: only fixed, read-only checks and a short allow-list
// of actions, each of which asks for the administrator's password again.
import { execFile } from 'node:child_process';
import { readdir, stat, statfs } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { verify } from '@node-rs/argon2';
import { Router } from 'express';
import { config } from '../config.js';
import { one, query, isSqlite, sqlite } from '../db.js';
import { clearLogs, recentLogs } from '../lib/logbuf.js';
import { HttpError } from '../lib/util.js';
import { limiter, requireRole, resetBlockedCache } from '../middleware.js';
import { clearRuntimeCache } from '../services/runtime.js';
import { jobStatus, runHousekeeping } from '../services/scheduler.js';
import { runBackup } from '../services/backup.js';

const run = promisify(execFile);
const router = Router();
router.use(requireRole());

const units = () => String(config.env.MANAGED_SERVICES || '').split(',').map((s) => s.trim()).filter((s) => /^[\w@.-]+$/.test(s));
const canRestart = () => config.production || config.env.ALLOW_RESTART === '1';

async function confirmPassword(req) {
  const user = await one('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
  if (!req.body.password || !(await verify(user.password_hash, String(req.body.password)))) {
    throw new HttpError(403, 'Your password is not correct', { password: 'Incorrect' });
  }
}

async function dirSize(dir, budget = { files: 40000 }) {
  let total = 0;
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { return 0; }
  for (const entry of entries) {
    if (budget.files-- <= 0) return total;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) total += await dirSize(full, budget);
    else { try { total += (await stat(full)).size; } catch { /* file vanished */ } }
  }
  return total;
}

async function disk(label, where) {
  try {
    const s = await statfs(where);
    return { label, path: where, total: s.blocks * s.bsize, free: s.bavail * s.bsize };
  } catch { return { label, path: where, total: 0, free: 0 }; }
}

async function webHealth() {
  const started = Date.now();
  try {
    const res = await fetch(config.siteUrl, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(5000) });
    return { url: config.siteUrl, ok: res.status < 500, status: res.status, ms: Date.now() - started };
  } catch (error) {
    return { url: config.siteUrl, ok: false, status: 0, ms: Date.now() - started, error: error.cause?.code || error.message };
  }
}

async function serviceStates() {
  if (process.platform !== 'linux') return [];
  return Promise.all(units().map(async (unit) => {
    try {
      const { stdout } = await run('systemctl', ['is-active', unit], { timeout: 4000 });
      return { unit, active: stdout.trim() };
    } catch (error) {
      return { unit, active: String(error.stdout || 'unknown').trim() || 'unknown' };
    }
  }));
}

// SQLite keeps everything in one file: its size is shown against the first table so that the total is right.
async function sqliteTables() {
  const size = (await stat(config.sqlitePath)).size;
  return sqlite.sizes().sort((a, b) => b.rows - a.rows).slice(0, 12).map((t, i) => ({ ...t, bytes: i ? 0 : size }));
}

router.get('/overview', async (req, res) => {
  const [db, tables, queue, backup, web, services, uploads, priv, backups] = await Promise.all([
    isSqlite ? [{ Variable_name: 'Uptime', Value: Math.round(process.uptime()) }, { Variable_name: 'Threads_connected', Value: 1 }]
      : query("SHOW GLOBAL STATUS WHERE Variable_name IN ('Uptime','Threads_connected')").catch(() => []),
    isSqlite ? sqliteTables()
      : query(`SELECT table_name AS name, table_rows AS \`rows\`, data_length + index_length AS bytes
      FROM information_schema.tables WHERE table_schema = DATABASE() ORDER BY bytes DESC LIMIT 12`),
    one(`SELECT (SELECT COUNT(*) FROM notifications WHERE status = 'queued') AS queued,
      (SELECT COUNT(*) FROM notifications WHERE status = 'failed') AS failed,
      (SELECT COUNT(*) FROM campaigns WHERE status = 'sending') AS sending,
      (SELECT COUNT(*) FROM automation_runs WHERE status = 'active') AS runs,
      (SELECT COUNT(*) FROM blog_plan WHERE status = 'failed') AS blog_failed`),
    one('SELECT created_at, status FROM backups ORDER BY id DESC LIMIT 1').catch(() => null),
    webHealth(), serviceStates(), dirSize(config.uploadDir), dirSize(config.privateDir), dirSize(config.backupDir),
  ]);
  const version = await one('SELECT VERSION() AS v');
  const status = Object.fromEntries(db.map((r) => [r.Variable_name, Number(r.Value)]));
  const sizeTotal = tables.reduce((n, t) => n + Number(t.bytes), 0);
  res.json({
    host: {
      hostname: os.hostname(), platform: `${os.type()} ${os.release()}`, arch: os.arch(), cpus: os.cpus().length,
      load: os.loadavg(), uptime: os.uptime(), memTotal: os.totalmem(), memFree: os.freemem(),
    },
    process: { pid: process.pid, node: process.version, uptime: process.uptime(), rss: process.memoryUsage().rss, heap: process.memoryUsage().heapUsed, env: config.production ? 'production' : 'development' },
    disks: await Promise.all([disk('Application', config.uploadDir), disk('Backups', config.backupDir)]),
    storage: { uploads, private: priv, backups },
    db: { version: version.v, uptime: status.Uptime || 0, connections: status.Threads_connected || 0, bytes: sizeTotal, tables: tables.map((t) => ({ name: t.name, rows: Number(t.rows), bytes: Number(t.bytes) })) },
    web, services, jobs: jobStatus, queue: Object.fromEntries(Object.entries(queue).map(([k, v]) => [k, Number(v)])),
    lastBackup: backup, managedServices: units(), canRestart: canRestart(),
  });
});

router.get('/logs', (req, res) => res.json(recentLogs(Math.min(300, Number(req.query.limit) || 100))));
router.delete('/logs', (req, res) => { clearLogs(); res.json({ ok: true }); });

router.post('/cache/clear', (req, res) => {
  clearRuntimeCache();
  resetBlockedCache();
  res.json({ ok: true });
});

router.post('/housekeeping', limiter(5, 10), async (req, res) => {
  await runHousekeeping();
  res.json({ ok: true });
});

router.post('/backup', limiter(5, 10), async (req, res) => res.json(await runBackup()));

// The process exits and the service manager (systemd, pm2) starts it again. Without one, it simply stops.
router.post('/restart-api', limiter(3, 10), async (req, res) => {
  if (!canRestart()) throw new HttpError(400, 'Restarting from the dashboard is only available on the live server (or set ALLOW_RESTART=1).');
  await confirmPassword(req);
  res.json({ ok: true, message: 'The API is restarting. This page reconnects in a few seconds.' });
  setTimeout(() => process.exit(0), 600);
});

router.post('/services/:unit/restart', limiter(5, 10), async (req, res) => {
  const unit = String(req.params.unit);
  if (!units().includes(unit)) throw new HttpError(404, 'That service is not on the managed list (MANAGED_SERVICES)');
  if (process.platform !== 'linux') throw new HttpError(400, 'Service control needs a Linux server with systemd');
  await confirmPassword(req);
  try {
    await run('sudo', ['-n', 'systemctl', 'restart', unit], { timeout: 30000 });
  } catch (error) {
    throw new HttpError(500, `Could not restart ${unit}: ${String(error.stderr || error.message).slice(0, 200)}. The server user needs a sudoers rule for this command.`);
  }
  res.json({ ok: true });
});

export default router;

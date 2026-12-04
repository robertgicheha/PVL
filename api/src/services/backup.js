// Encrypted logical backup: database rows + private files, gzip then AES-256-GCM.
// Public uploads are large and static; back them up at server level (see docs/DEPLOYMENT.md).
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { config } from '../config.js';
import { insert, isSqlite, pool, query, sqlite } from '../db.js';
import { decrypt, encrypt } from '../lib/util.js';

const SKIP = new Set(['backups', 'analytics_cache', 'sessions']);

async function tableNames() {
  if (isSqlite) return sqlite.tables().filter((n) => !SKIP.has(n));
  const rows = await query(
    "SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'");
  return rows.map((r) => r.name).filter((n) => !SKIP.has(n));
}

export async function runBackup() {
  try {
    await mkdir(config.backupDir, { recursive: true });
    const dump = { createdAt: new Date().toISOString(), tables: {}, files: {} };
    for (const name of await tableNames()) dump.tables[name] = await query('SELECT * FROM ??', [name]);
    for (const name of await readdir(config.privateDir).catch(() => [])) {
      dump.files[name] = (await readFile(path.join(config.privateDir, name))).toString('base64');
    }
    const filename = `pawil-${dump.createdAt.replace(/[:.]/g, '-')}.backup`;
    const payload = encrypt(gzipSync(JSON.stringify(dump)));
    await writeFile(path.join(config.backupDir, filename), payload);
    await insert('backups', { filename, size: payload.length, status: 'ok' });
    await prune();
    return { filename, size: payload.length };
  } catch (error) {
    await insert('backups', { status: 'failed', error: String(error.message).slice(0, 500) }).catch(() => {});
    throw error;
  }
}

async function prune() {
  const cutoff = Date.now() - config.backupRetentionDays * 86400000;
  for (const name of await readdir(config.backupDir)) {
    const file = path.join(config.backupDir, name);
    if (name.endsWith('.backup') && (await stat(file)).mtimeMs < cutoff) await rm(file);
  }
}

export async function readBackup(file) {
  const dump = JSON.parse(gunzipSync(decrypt(await readFile(file))).toString('utf8'));
  return dump;
}

/** Replaces all rows in the backed-up tables. Run against a migrated database. */
export async function restoreBackup(file) {
  const dump = await readBackup(file);
  if (isSqlite) sqlite.replaceTables(dump.tables);
  else await replaceMysqlTables(dump);
  await mkdir(config.privateDir, { recursive: true });
  for (const [name, data] of Object.entries(dump.files)) {
    await writeFile(path.join(config.privateDir, path.basename(name)), Buffer.from(data, 'base64'));
  }
  return Object.fromEntries(Object.entries(dump.tables).map(([k, v]) => [k, v.length]));
}

async function replaceMysqlTables(dump) {
  const connection = await pool.getConnection();
  try {
    const [generated] = await connection.query(
      "SELECT table_name AS t, column_name AS c FROM information_schema.columns WHERE table_schema = DATABASE() AND extra LIKE '%STORED GENERATED%'");
    const [columns] = await connection.query(
      "SELECT table_name AS t, column_name AS c FROM information_schema.columns WHERE table_schema = DATABASE() AND data_type IN ('datetime','json')");
    const typed = new Set(columns.map((r) => `${r.t}.${r.c}`));
    const virtual = new Set(generated.map((r) => `${r.t}.${r.c}`));
    await connection.beginTransaction();
    await connection.query('SET FOREIGN_KEY_CHECKS = 0');
    for (const [table, rows] of Object.entries(dump.tables)) {
      await connection.query('DELETE FROM ??', [table]);
      for (const row of rows) {
        const record = {};
        for (const [key, value] of Object.entries(row)) {
          if (virtual.has(`${table}.${key}`)) continue;
          if (value === null) record[key] = null;
          else if (typeof value === 'object') record[key] = JSON.stringify(value);
          else if (typed.has(`${table}.${key}`) && /^\d{4}-\d{2}-\d{2}T/.test(value)) record[key] = new Date(value);
          else record[key] = value;
        }
        await connection.query('INSERT INTO ?? SET ?', [table, record]);
      }
    }
    await connection.query('SET FOREIGN_KEY_CHECKS = 1');
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

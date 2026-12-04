import mysql from 'mysql2/promise';
import { config } from './config.js';

export const isSqlite = config.dbClient === 'sqlite';
// Loaded only when used: node:sqlite needs Node 24 or newer.
const sqlite = isSqlite ? (await import('./sqlite.js')).openSqlite(config.sqlitePath) : null;

export const pool = isSqlite ? { end: async () => sqlite.close() } : mysql.createPool({
  ...config.db,
  connectionLimit: 10,
  timezone: 'Z',
  charset: 'utf8mb4',
  // JSON columns come back already parsed
  jsonStrings: false,
});
if (!isSqlite) pool.on('connection', (connection) => connection.query("SET time_zone = '+00:00'"));

export async function query(sql, params = []) {
  if (isSqlite) return sqlite.run(sql, params);
  const [rows] = await pool.query(sql, params);
  return rows;
}

/** SQLite-only operations (schema, restore, sizes); null when MySQL is used. */
export { sqlite };

export async function one(sql, params = []) {
  const rows = await query(sql, params);
  return rows[0] || null;
}

export async function insert(table, data) {
  const result = await query('INSERT INTO ?? SET ?', [table, data]);
  return result.insertId;
}

export async function update(table, id, data) {
  if (!Object.keys(data).length) return;
  await query('UPDATE ?? SET ? WHERE id = ?', [table, data, id]);
}

export async function getSetting(key, fallback = null) {
  const row = await one('SELECT v FROM settings WHERE k = ?', [key]);
  return row ? row.v : fallback;
}

export async function setSetting(key, value) {
  const json = JSON.stringify(value);
  await query('INSERT INTO settings (k, v) VALUES (?, ?) ON DUPLICATE KEY UPDATE v = ?', [key, json, json]);
}

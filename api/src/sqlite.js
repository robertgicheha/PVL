// SQLite for hosts without MySQL (Render). The rest of the API keeps writing MySQL SQL and
// src/schema.sql stays the single description of the tables: both are translated here.
// Needs Node 24 or newer (built-in node:sqlite).
import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const pad = (n) => String(n).padStart(2, '0');
/** Stored like MySQL DATETIME: UTC, "YYYY-MM-DD HH:MM:SS". */
const stamp = (date) => date.toISOString().slice(0, 19).replace('T', ' ');
const parseDate = (text) => new Date(`${text.replace(' ', 'T')}Z`);
const DATE_TEXT = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;

// ── MySQL functions SQLite does not have ──
const UNIT_MS = { MINUTE: 60000, HOUR: 3600000, DAY: 86400000 };
const functions = {
  UTC_TIMESTAMP: () => stamp(new Date()),
  UTC_DATE: () => new Date().toISOString().slice(0, 10),
  DATE_SHIFT: (value, sign, amount, unit) => (value === null ? null : stamp(new Date(parseDate(value).getTime() + sign * amount * UNIT_MS[unit]))),
  DATE_FORMAT: (value, format) => {
    if (value === null) return null;
    const d = parseDate(value);
    const parts = { Y: d.getUTCFullYear(), m: pad(d.getUTCMonth() + 1), d: pad(d.getUTCDate()), H: pad(d.getUTCHours()), i: pad(d.getUTCMinutes()), s: pad(d.getUTCSeconds()) };
    return format.replace(/%([YmdHis])/g, (all, key) => parts[key]);
  },
  CONCAT: (...values) => (values.includes(null) ? null : values.join('')),
  GREATEST: (...values) => (values.includes(null) ? null : values.reduce((a, b) => (b > a ? b : a))),
  JSON_CONTAINS: (list, item) => {
    if (list === null || item === null) return null;
    const all = JSON.parse(list);
    return Number((Array.isArray(all) ? all : [all]).includes(JSON.parse(item)));
  },
  FIND_IN_SET: (item, list) => (item === null || list === null ? null
    : list.split(',').findIndex((x) => x.toLowerCase() === String(item).toLowerCase()) + 1),
  RANDOM_BYTES: (length) => randomBytes(Number(length)),
};

// ── Queries ──
export function translate(sql) {
  let out = sql
    .replace(/\bINSERT IGNORE\b/g, 'INSERT OR IGNORE')
    .replace(/\bIF\(/g, 'iif(')
    .replace(/([A-Za-z_][\w.]*(?:\(\))?)\s*([+-])\s*INTERVAL\s+(\d+|\?)\s+(MINUTE|HOUR|DAY)\b/g,
      (all, value, sign, amount, unit) => `DATE_SHIFT(${value}, ${sign}1, ${amount}, '${unit}')`)
    .replace(/\bLIKE \?/g, "LIKE ? ESCAPE '\\'");
  const upsert = out.indexOf('ON DUPLICATE KEY UPDATE');
  if (upsert >= 0) {
    out = `${out.slice(0, upsert)}ON CONFLICT DO UPDATE SET${out.slice(upsert + 'ON DUPLICATE KEY UPDATE'.length)
      .replace(/\bVALUES\((\w+)\)/g, 'excluded.$1')}`;
  }
  return out;
}

const quoteName = (name) => `\`${String(name).replaceAll('`', '``')}\``;
function bindable(value) {
  if (value === undefined || value === null) return null;
  if (value instanceof Date) return stamp(value);
  if (typeof value === 'boolean') return value ? 1n : 0n;
  // whole numbers must be bound as integers, or a text column would receive "1.0"
  if (Number.isSafeInteger(value)) return BigInt(value);
  return value;
}
const isRecord = (v) => v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date) && !ArrayBuffer.isView(v);

/** Expands the placeholders mysql2 understands: ?? (name), ? (value, list, or SET object). */
export function format(sql, params) {
  const values = [];
  let next = 0;
  const text = sql.replace(/'(?:[^'\\]|\\.|'')*'|(\bSET\s+)?(\?\?|\?)/g, (match, set, mark) => {
    if (!mark) return match;
    const param = params[next++];
    if (mark === '??') return `${set || ''}${quoteName(param)}`;
    if (set && isRecord(param)) {
      const keys = Object.keys(param);
      keys.forEach((k) => values.push(bindable(param[k])));
      return /^\s*INSERT\b/i.test(sql)
        ? `(${keys.map(quoteName).join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`
        : `${set}${keys.map((k) => `${quoteName(k)} = ?`).join(', ')}`;
    }
    if (Array.isArray(param)) {
      param.forEach((v) => values.push(bindable(v)));
      return `${set || ''}${param.map(() => '?').join(', ') || 'NULL'}`;
    }
    values.push(bindable(param));
    return `${set || ''}?`;
  });
  return { text, values };
}

// ── Tables ──
function splitTopLevel(body) {
  const parts = [];
  let depth = 0;
  let quoted = false;
  let current = '';
  for (const char of body) {
    if (char === "'") quoted = !quoted;
    if (!quoted && char === '(') depth += 1;
    if (!quoted && char === ')') depth -= 1;
    if (!quoted && !depth && char === ',') { parts.push(current.trim()); current = ''; } else current += char;
  }
  parts.push(current.trim());
  return parts.filter(Boolean);
}

/** One MySQL column definition, such as "role ENUM('a','b') NOT NULL", in SQLite form. */
export function columnDefinition(definition) {
  const name = definition.match(/^`?(\w+)`?/)[1];
  return definition
    .replace(/\b(?:BIG)?INT AUTO_INCREMENT PRIMARY KEY\b/, 'INTEGER PRIMARY KEY AUTOINCREMENT')
    .replace(/\s+ON UPDATE CURRENT_TIMESTAMP\b/, '')
    // MySQL compares text without regard to case (email addresses, slugs)
    .replace(/\bENUM(\([^)]*\))/, `TEXT COLLATE NOCASE CHECK (\`${name}\` IN $1)`)
    .replace(/\b(VARCHAR\(\d+\)|MEDIUMTEXT|(?<=^`?\w+`? )TEXT)/, '$1 COLLATE NOCASE')
    // "JSON" alone would give the column numeric affinity
    .replace(/(?<=^`?\w+`? )JSON\b/, 'JSON_TEXT')
    .replace(/\bIF\(/g, 'iif(');
}

export function translateSchema(sql) {
  const statements = [];
  const clean = sql.replace(/\/\*[\s\S]*?\*\//g, '').replace(/--.*$/gm, '');
  for (const [, table, body] of clean.matchAll(/CREATE TABLE IF NOT EXISTS (\w+) \(([\s\S]*?)\n\);/g)) {
    const lines = [];
    const indexes = [];
    let touches = false;
    for (const part of splitTopLevel(body)) {
      const index = part.match(/^INDEX \(([^)]*)\)$/);
      if (index) indexes.push(index[1]);
      else if (/^(UNIQUE|PRIMARY KEY|FOREIGN KEY)\b/.test(part)) lines.push(part.replace(/^UNIQUE KEY\b/, 'UNIQUE'));
      else {
        if (/ON UPDATE CURRENT_TIMESTAMP/.test(part)) touches = true;
        lines.push(columnDefinition(part));
      }
    }
    statements.push(`CREATE TABLE IF NOT EXISTS ${table} (\n  ${lines.join(',\n  ')}\n)`);
    indexes.forEach((columns, n) => statements.push(`CREATE INDEX IF NOT EXISTS ${table}_idx${n} ON ${table} (${columns})`));
    if (touches) {
      statements.push(`CREATE TRIGGER IF NOT EXISTS ${table}_touch AFTER UPDATE ON ${table} FOR EACH ROW WHEN NEW.updated_at IS OLD.updated_at
        BEGIN UPDATE ${table} SET updated_at = CURRENT_TIMESTAMP WHERE rowid = NEW.rowid; END`);
    }
  }
  return statements;
}

// ── The database ──
export function openSqlite(file) {
  mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA busy_timeout = 10000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON');
  for (const [name, fn] of Object.entries(functions)) {
    db.function(name, { varargs: true }, fn);
  }
  db.function('VERSION', () => `SQLite ${db.prepare('SELECT sqlite_version() AS v').get().v}`);

  function run(sql, params = []) {
    // Placeholders are filled first, while the text is still MySQL: translating adds "ESCAPE '\'", whose backslash
    // the placeholder reader would take (as MySQL does) to escape the closing quote.
    const { text, values } = format(sql, params);
    try {
      const statement = db.prepare(translate(text));
      const columns = statement.columns();
      if (!columns.length) {
        const result = statement.run(...values);
        const affectedRows = Number(result.changes);
        return { affectedRows, insertId: affectedRows ? Number(result.lastInsertRowid) : 0 };
      }
      return statement.all(...values).map((row) => {
        const record = { ...row };
        for (const { name, type } of columns) {
          const value = record[name];
          if (typeof value !== 'string') continue;
          if (type === 'JSON_TEXT') record[name] = JSON.parse(value);
          else if ((type === 'DATETIME' || type === null) && DATE_TEXT.test(value)) record[name] = parseDate(value);
        }
        return record;
      });
    } catch (error) {
      // the code the rest of the API checks for (2067 unique, 1555 primary key)
      if (error.errcode === 2067 || error.errcode === 1555) error.code = 'ER_DUP_ENTRY';
      throw error;
    }
  }

  const tables = () => db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map((r) => r.name);
  const columnsOf = (table) => db.prepare(`PRAGMA table_xinfo(${quoteName(table)})`).all();

  return {
    run,
    tables,
    applySchema(sql) { for (const statement of translateSchema(sql)) db.exec(statement); },
    hasColumn: (table, name) => columnsOf(table).some((c) => c.name === name),
    addColumn(table, name, type) { db.exec(`ALTER TABLE ${quoteName(table)} ADD COLUMN ${columnDefinition(`${name} ${type}`)}`); },
    /** Replaces all rows of the given tables with the rows of a backup (from MySQL or SQLite). */
    replaceTables(dump) {
      db.exec('PRAGMA foreign_keys = OFF');
      try {
        db.exec('BEGIN IMMEDIATE');
        for (const [table, rows] of Object.entries(dump)) {
          const columns = new Map(columnsOf(table).map((c) => [c.name, c]));
          run('DELETE FROM ??', [table]);
          for (const row of rows) {
            const record = {};
            for (const [key, value] of Object.entries(row)) {
              const column = columns.get(key);
              if (column?.hidden) continue; // generated by the database
              if (value === null) record[key] = null;
              else if (column?.type === 'JSON_TEXT') record[key] = JSON.stringify(value);
              else if (column?.type === 'DATETIME' && /^\d{4}-\d{2}-\d{2}T/.test(value)) record[key] = new Date(value);
              else record[key] = value;
            }
            run('INSERT INTO ?? SET ?', [table, record]);
          }
        }
        // sign-ins belong to the users that were just replaced
        db.exec('DELETE FROM sessions');
        db.exec('COMMIT');
      } catch (error) {
        if (db.isTransaction) db.exec('ROLLBACK');
        throw error;
      } finally {
        db.exec('PRAGMA foreign_keys = ON');
      }
    },
    sizes: () => tables().map((name) => ({ name, rows: db.prepare(`SELECT COUNT(*) AS n FROM ${quoteName(name)}`).get().n })),
    close: () => db.close(),
  };
}

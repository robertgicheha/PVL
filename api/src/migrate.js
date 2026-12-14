import { readFile } from 'node:fs/promises';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { config, ROOT } from './config.js';
import { isSqlite, sqlite } from './db.js';

const sql = await readFile(path.join(ROOT, 'src', 'schema.sql'), 'utf8');
const connection = isSqlite
  ? { query: async (text, params) => [sqlite.run(text, params)], end: async () => sqlite.close() }
  : await mysql.createConnection({ ...config.db, multipleStatements: true });
if (isSqlite) sqlite.applySchema(sql);
else await connection.query(sql);
// Databases created before these columns existed: add them (CREATE TABLE IF NOT EXISTS will not).
const hero = [['hero_image', 'VARCHAR(300)'], ['hero_image_alt', 'VARCHAR(300)']];
const extra = { users: [['job_title', 'VARCHAR(120)'], ['location', 'VARCHAR(120)'], ['avatar', 'VARCHAR(300)'],
  ['username', 'VARCHAR(60) NULL'], ['recovery_codes', 'TEXT NULL'], ['setup_pending', 'TINYINT(1) NOT NULL DEFAULT 0']], leads: [['county', 'VARCHAR(60)'], ['town', 'VARCHAR(80)']], testimonials: [['rating', 'TINYINT NOT NULL DEFAULT 0']], services: hero, locations: hero, industries: hero, pages: [['eyebrow', 'VARCHAR(120)'], ['hero_image', 'VARCHAR(300)'], ['hero_image_alt', 'VARCHAR(300)'],
  ['cta_label', 'VARCHAR(60)'], ['cta_url', 'VARCHAR(300)'], ['builder_html', 'MEDIUMTEXT']] };
const seoExtra = [['focus_keyword', 'VARCHAR(120)'], ['canonical_url', 'VARCHAR(300)'], ['noindex', 'TINYINT(1) NOT NULL DEFAULT 0'], ['og_image', 'VARCHAR(300)']];
extra.pages.push(...seoExtra, ['tags', 'VARCHAR(400)'], ['author_id', 'INT NULL'], ['publish_at', 'DATETIME NULL']);
extra.posts = seoExtra;
extra.projects = [['location', 'VARCHAR(160)'], ['client_public', 'VARCHAR(160)'], ['year', 'VARCHAR(20)'], ['size_area', 'VARCHAR(100)'],
  ['length_m', 'DECIMAL(6,2)'], ['width_m', 'DECIMAL(6,2)'],
  ['extra_info', 'MEDIUMTEXT'], ['documents', 'JSON NULL'], ['plan', 'JSON NULL'],
  ['focus_keyword', 'VARCHAR(120)'], ['og_image', 'VARCHAR(300)'], ['noindex', 'TINYINT(1) NOT NULL DEFAULT 0'],
  ['video', 'VARCHAR(300)'], ['video_title', 'VARCHAR(160)'], ['video_text', 'TEXT'], ['layout_image', 'VARCHAR(300)'], ['layout_image_alt', 'VARCHAR(300)']];
extra.media = [['kind', "VARCHAR(12) NOT NULL DEFAULT 'image'"], ['status', "VARCHAR(12) NOT NULL DEFAULT 'ready'"],
  ['poster', 'VARCHAR(300)'], ['fallback', 'VARCHAR(300)'], ['error', 'VARCHAR(300)'],
  ['title', 'VARCHAR(200)'], ['caption', 'VARCHAR(300)'], ['description', 'TEXT']];
extra.blog_plan = [['fixed', 'TINYINT(1) NOT NULL DEFAULT 0'], ['image_mode', 'VARCHAR(10)']];
extra.consent_log = [['action', 'VARCHAR(20)'], ['page', 'VARCHAR(300)'], ['source', 'VARCHAR(190)'], ['device', 'VARCHAR(20)']];
extra.leads = [...extra.leads, ['visitor_id', 'VARCHAR(64) NULL']];
for (const [table, columns] of Object.entries(extra)) {
  for (const [name, type] of columns) {
    if (isSqlite) {
      if (!sqlite.hasColumn(table, name)) sqlite.addColumn(table, name, type);
      continue;
    }
    const [found] = await connection.query(
      'SELECT 1 FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?', [table, name]);
    if (!found.length) await connection.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${name}\` ${type}`);
  }
}
// People who already signed up or enquired become CRM contacts. Only confirmed newsletter
// subscribers are marked as subscribed; enquiries are NOT marketing consent.
await connection.query(`INSERT IGNORE INTO lists (name, description) VALUES ('Newsletter', 'People who subscribed on the website')`);
await connection.query(`INSERT IGNORE INTO contacts (email, source, email_status, token, tags, created_at)
  SELECT email, 'Newsletter', IF(status = 'confirmed', 'subscribed', IF(status = 'unsubscribed', 'unsubscribed', 'none')),
    LOWER(HEX(RANDOM_BYTES(16))), JSON_ARRAY('newsletter'), created_at FROM subscribers WHERE status <> 'pending'`);
await connection.query(`INSERT IGNORE INTO contact_lists (contact_id, list_id)
  SELECT c.id, (SELECT id FROM lists WHERE name = 'Newsletter') FROM contacts c WHERE c.email_status = 'subscribed'`);
await connection.query(`INSERT IGNORE INTO contacts (name, email, source, token, tags, created_at)
  SELECT name, email, 'Website enquiry', LOWER(HEX(RANDOM_BYTES(16))), JSON_ARRAY('lead'), created_at FROM leads
  WHERE email IS NOT NULL AND email <> ''`);
await connection.query(`INSERT IGNORE INTO contacts (name, phone, source, token, tags, created_at)
  SELECT name, phone, 'Website enquiry', LOWER(HEX(RANDOM_BYTES(16))), JSON_ARRAY('lead'), created_at FROM leads
  WHERE phone IS NOT NULL AND phone <> '' AND (email IS NULL OR email = '')`);
// Content added to the website after it went live (FAQs, project locations, downloads). Each runs once.
await (await import('./updates.js')).applyUpdates();
await connection.end();
if (!isSqlite) await (await import('./db.js')).pool.end();
console.log(`Schema applied to ${isSqlite ? config.sqlitePath : config.db.database}`);

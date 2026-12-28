// Empties the database so that `npm run migrate` can rebuild the whole website from the seed files.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { config, ROOT } from '../config.js';
import { isSqlite, pool, query } from '../db.js';

const schema = await readFile(path.join(ROOT, 'src', 'schema.sql'), 'utf8');
const tables = [...schema.matchAll(/CREATE TABLE IF NOT EXISTS `?(\w+)`?/g)].map((m) => m[1]);

if (isSqlite) await query('PRAGMA foreign_keys = OFF');
else await query('SET FOREIGN_KEY_CHECKS = 0');
for (const table of tables) await query('DELETE FROM ??', [table]);
if (isSqlite) {
  await query('DELETE FROM sqlite_sequence').catch(() => {});
  await query('PRAGMA foreign_keys = ON');
} else {
  await query('SET FOREIGN_KEY_CHECKS = 1');
}
await pool.end();
console.log(`Removed all content from ${tables.length} tables in ${isSqlite ? config.sqlitePath : config.db.database}. Run npm run migrate to restore everything.`);

// Usage: npm run restore -- backups/<file>.backup --yes
// Overwrites the database named in .env. For the quarterly test restore, point DB_NAME at a scratch database.
import path from 'node:path';
import { config } from '../config.js';
import { pool } from '../db.js';
import { restoreBackup } from '../services/backup.js';

const [file, confirm] = process.argv.slice(2);
if (!file || confirm !== '--yes') {
  console.log(`Usage: npm run restore -- <file> --yes\nThis replaces all data in database "${config.dbClient === 'sqlite' ? config.sqlitePath : config.db.database}".`);
  process.exit(1);
}
console.table(await restoreBackup(path.resolve(file)));
await pool.end();

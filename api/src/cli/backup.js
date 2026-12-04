import { pool } from '../db.js';
import { runBackup } from '../services/backup.js';

console.log(await runBackup());
await pool.end();

// Exit code 10 when the database is still empty and should be filled (used by deploy/render/start.mjs).
import { one, pool } from '../db.js';

const found = await one('SELECT (SELECT COUNT(*) FROM services) AS services, (SELECT COUNT(*) FROM users) AS users');
await pool.end();
process.exit(found.services && found.users ? 0 : 10);

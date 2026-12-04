// Test entries for the "Our partners" carousel: seven copies of the Pawil logo with made-up names.
// For development only. They are never part of the seed, so a live website does not get them.
//   npm run demo-clients            adds them
//   npm run demo-clients -- remove  takes them away again
import { config } from '../config.js';
import { insert, one, pool, query } from '../db.js';

const PREFIX = 'Demo client ';

if (config.production) {
  console.error('Not run: demo clients must never be added to a live website.');
  process.exit(1);
}
if (process.argv[2] === 'remove') {
  const result = await query('DELETE FROM clients WHERE name LIKE ?', [`${PREFIX}%`]);
  console.log(`Removed ${result.affectedRows} demo clients.`);
} else if ((await one('SELECT COUNT(*) AS n FROM clients WHERE name LIKE ?', [`${PREFIX}%`])).n) {
  console.log('Demo clients are already there.');
} else {
  for (let i = 1; i <= 7; i++) await insert('clients', { name: `${PREFIX}${i}`, image: '/brand/logo-214.webp', sort_order: 100 + i, status: 'published' });
  console.log('Added 7 demo clients with the Pawil logo.');
}
await pool.end();
process.exit(0);

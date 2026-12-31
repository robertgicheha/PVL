// Copies the data on this computer (MySQL) to the live site (SQLite on Render). One direction only:
// it REPLACES everything in the live database, including enquiries received there since the last copy.
// A backup of the live database is taken first. DATA_KEY must be the same on both sides.
// Usage: node scripts/push-to-render.mjs <ssh-address-from-render> --yes
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [address, confirm] = process.argv.slice(2);
if (!address || address.startsWith('-') || confirm !== '--yes') {
  console.error('Usage: node scripts/push-to-render.mjs <ssh-address> --yes\nThis replaces all data on the live site with the data on this computer.');
  process.exit(1);
}
const api = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../api');
const run = (command, args, cwd = api) => execFileSync(command, args, { cwd, stdio: 'inherit' });
const { config } = await import('../api/src/config.js');
if (config.dbClient !== 'mysql') throw new Error('Run this on your computer, with DB_CLIENT=mysql');

const list = () => (existsSync(config.backupDir) ? readdirSync(config.backupDir).filter((n) => n.endsWith('.backup')) : []);
const before = new Set(list());
run(process.execPath, ['src/cli/backup.js']);
const file = list().find((n) => !before.has(n));
if (!file) throw new Error('No new backup file was written');

run('ssh', [address, 'mkdir -p /data/backups /data/uploads']);
run('scp', [path.relative(api, path.join(config.backupDir, file)), `${address}:/data/backups/${file}`]);
for (const folder of ['media', 'avatars', 'files']) {
  if (existsSync(path.join(api, 'uploads', folder))) run('scp', ['-r', `uploads/${folder}`, `${address}:/data/uploads/`]);
}
const live = 'node deploy/render/with-env.mjs';
run('ssh', [address, `cd /app && ${live} src/cli/backup.js && ${live} src/cli/restore.js /data/backups/${file} --yes; status=$?; chown -R node:node /data; exit $status`]);
console.log('The live site now has the data from this computer. Restart the service in Render.');

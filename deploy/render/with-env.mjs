// For commands typed over SSH on the live container: runs an API script with the same settings as the running website.
// An SSH session is not guaranteed to receive the service's environment variables, so they are read from the main
// process. Usage (as root, in /app): node deploy/render/with-env.mjs src/cli/backup.js
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const running = Object.fromEntries(readFileSync('/proc/1/environ', 'utf8').split('\0').filter(Boolean)
  .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]));
const done = spawnSync(process.execPath, process.argv.slice(2), {
  cwd: fileURLToPath(new URL('../../api/', import.meta.url)), stdio: 'inherit', env: { ...process.env, ...running },
});
process.exit(done.status ?? 1);

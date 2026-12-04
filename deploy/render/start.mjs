// Starts the website inside its container (Render, or any other Docker host):
//   1. prepares the persistent disk,  2. waits for MySQL (not needed for SQLite),  3. creates or updates the tables,
//   4. fills an empty database,       5. runs the API and the public web server together.
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const apiDir = path.join(root, 'api');
const webDir = path.join(root, 'web');
const data = process.env.DATA_DIR || '/data';
const publicPort = process.env.PORT || '10000';
// The API is only reached from inside the container. It must not share the public port, whatever PORT is set to.
const apiPort = [process.env.API_PORT, '4000', '4001'].find((port) => port && port !== publicPort);

// Render gives the public address itself. Set SITE_URL once the site has its own domain.
// An address of this computer, copied over from a local .env file, would make sign-in and forms fail.
if (process.env.RENDER_EXTERNAL_URL && /\/\/(localhost|127\.0\.0\.1)\b/.test(process.env.SITE_URL || '')) {
  console.warn(`WARNING: ignoring SITE_URL=${process.env.SITE_URL} and using ${process.env.RENDER_EXTERNAL_URL}. Remove SITE_URL in Render.`);
  delete process.env.SITE_URL;
}
process.env.SITE_URL ||= process.env.RENDER_EXTERNAL_URL || `http://localhost:${publicPort}`;
process.env.NODE_ENV ||= 'production';

// ── The disk ──
// Without a disk the site still starts, but everything written to it (with SQLite, the whole database) is lost at
// the next deploy or restart. Say so clearly in the log.
if (process.env.RENDER && !readFileSync('/proc/mounts', 'utf8').includes(` ${data} `)) {
  console.warn(`WARNING: no disk is attached at ${data}. Data and uploads will be ERASED at the next deploy or restart.`);
}
for (const name of ['uploads', 'private', 'backups']) mkdirSync(path.join(data, name), { recursive: true });
// Pictures that come with the code. Files already on the disk are never overwritten.
cpSync(path.join(apiDir, 'uploads-seed'), path.join(data, 'uploads'), { recursive: true, force: false });
// The disk is mounted owned by root; the website itself runs as the unprivileged "node" user.
const asRoot = process.getuid?.() === 0;
if (asRoot) execFileSync('chown', ['-R', 'node:node', data]);
const user = asRoot ? { uid: 1000, gid: 1000 } : {};

const run = (cwd, script, env = {}) => spawn(process.execPath, [script], {
  cwd, stdio: 'inherit', ...user, env: { ...process.env, HOME: asRoot ? '/home/node' : process.env.HOME, ...env },
});
const finish = (child) => new Promise((resolve, reject) => {
  child.on('error', reject);
  child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${child.spawnargs[1]} stopped with code ${code}`))));
});

// ── The database ──
const { config } = await import('../../api/src/config.js');
async function waitForMysql() {
  const mysql = createRequire(path.join(apiDir, 'package.json'))('mysql2/promise');
  // A new MySQL service needs a minute or two before it accepts connections.
  for (let attempt = 1; ; attempt += 1) {
    try { return await (await mysql.createConnection({ ...config.db, connectTimeout: 5000 })).end(); } catch (error) {
      if (attempt >= 60) throw new Error(`MySQL at ${config.db.host}:${config.db.port} could not be reached: ${error.message}`);
      if (attempt % 5 === 1) console.log(`Waiting for MySQL at ${config.db.host}:${config.db.port} (${error.code || error.message})`);
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
  }
}
if (config.dbClient === 'sqlite') console.log(`Using SQLite at ${config.sqlitePath}`);
else await waitForMysql();
await finish(run(apiDir, 'src/migrate.js'));

// Only an empty database is filled, so that anything deleted in the dashboard stays deleted.
const needsSeed = await new Promise((resolve, reject) => {
  const child = run(apiDir, 'src/cli/needs-seed.js');
  child.on('error', reject);
  child.on('exit', (code) => (code === 0 || code === 10 ? resolve(code === 10) : reject(new Error(`needs-seed stopped with code ${code}`))));
});
if (needsSeed) await finish(run(apiDir, 'src/seed.js'));

// ── The website ──
let stopping = false;
const children = new Set();
function start(name, cwd, script, env) {
  const child = run(cwd, script, env);
  children.add(child);
  child.on('exit', (code) => {
    children.delete(child);
    if (stopping) return;
    // "Restart the API" in the dashboard ends the API cleanly: start it again.
    if (name === 'API' && code === 0) return start(name, cwd, script, env);
    console.error(`The ${name} stopped unexpectedly (code ${code}). Stopping the container so that it is restarted.`);
    stop(1);
  });
}
function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill('SIGTERM');
  setTimeout(() => process.exit(code), 3000);
}
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => stop(0));

start('API', apiDir, 'src/server.js', { PORT: apiPort });
start('web server', webDir, 'serve/server.js', { PORT: publicPort, HOST: '0.0.0.0', API_BASE: `http://127.0.0.1:${apiPort}` });

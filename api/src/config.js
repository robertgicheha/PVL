import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envFile = path.join(ROOT, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const env = process.env;
const production = env.NODE_ENV === 'production';

/** Secrets must be set in production; development gets a fixed, clearly unsafe value. */
function secret(name) {
  const value = env[name];
  if (value && value.length >= 32) return value;
  if (production) throw new Error(`${name} must be set to at least 32 characters in production`);
  return `dev-only-insecure-${name}-000000000000000000`;
}

export const config = {
  production,
  port: Number(env.PORT || 4000),
  siteUrl: (env.SITE_URL || 'http://localhost:3000').replace(/\/$/, ''),
  trustProxy: Number(env.TRUST_PROXY ?? 1),
  // 'mysql' (default, localhost) or 'sqlite' (Render, which has no MySQL).
  dbClient: env.DB_CLIENT || (env.RENDER ? 'sqlite' : 'mysql'),
  sqlitePath: path.resolve(ROOT, env.SQLITE_PATH || path.join(env.DATA_DIR || 'data', 'pawil.sqlite')),
  db: {
    host: env.DB_HOST || '127.0.0.1',
    port: Number(env.DB_PORT || 3306),
    user: env.DB_USER || 'pawil',
    password: env.DB_PASSWORD || '',
    database: env.DB_NAME || 'pawil',
    // MySQL 8 password exchange: a same-machine database may hand over its public key;
    // a remote database must use TLS so credentials cannot be intercepted. DB_SSL=off is only for a database on a
    // private network that nothing else can reach (the Render private service in render.yaml).
    ...(['127.0.0.1', 'localhost', '::1'].includes(env.DB_HOST || '127.0.0.1') || env.DB_SSL === 'off'
      ? { allowPublicKeyRetrieval: true }
      : { ssl: { rejectUnauthorized: true } }),
  },
  jwtSecret: secret('JWT_SECRET'),
  internalSecret: secret('INTERNAL_SECRET'),
  dataKey: createHash('sha256').update(secret('DATA_KEY')).digest(),
  uploadDir: path.join(ROOT, 'uploads'),
  privateDir: path.join(ROOT, 'private'),
  backupDir: path.resolve(ROOT, env.BACKUP_DIR || 'backups'),
  backupRetentionDays: Number(env.BACKUP_RETENTION_DAYS || 30),
  env,
};

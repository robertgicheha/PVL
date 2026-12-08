// The signed-in person's own profile. Everyone can edit their name, job title, location and photo, and see their own
// work and sign-ins. Email addresses and roles are changed by an administrator under Users and roles.
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { config } from '../config.js';
import { verify } from '@node-rs/argon2';
import { one, query, update } from '../db.js';
import { limiter } from '../middleware.js';
import { clip, HttpError, token } from '../lib/util.js';
import { makeRecoveryCodes, readCodes } from './auth.js';
import { alert } from '../services/alerts.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1 } });
const folder = path.join(config.uploadDir, 'avatars');

router.get('/', async (req, res) => {
  const me = req.user.id;
  const sales = req.user.role !== 'editor';
  const [user, counts, enquiries, activity, signins] = await Promise.all([
    one('SELECT name, email, username, role, job_title, location, avatar, totp_enabled, recovery_codes, created_at FROM users WHERE id = ?', [me]),
    one(`SELECT
      (SELECT COUNT(*) FROM leads WHERE assigned_to = ?) AS assigned,
      (SELECT COUNT(*) FROM leads WHERE assigned_to = ? AND stage NOT IN ('won','lost') AND follow_up_at IS NOT NULL) AS followUps,
      (SELECT COUNT(*) FROM revisions WHERE user_id = ? AND created_at > UTC_TIMESTAMP() - INTERVAL 30 DAY) AS changes,
      (SELECT COUNT(*) FROM login_history WHERE user_id = ? AND success = 1 AND created_at > UTC_TIMESTAMP() - INTERVAL 30 DAY) AS signins,
      (SELECT COUNT(*) FROM media WHERE uploaded_by = ?) AS uploads,
      (SELECT COUNT(*) FROM sessions WHERE user_id = ? AND revoked_at IS NULL AND expires_at > UTC_TIMESTAMP()) AS sessions`,
    [me, me, me, me, me, me]),
    sales ? query('SELECT id, ref, name, service, type, stage, follow_up_at, created_at FROM leads WHERE assigned_to = ? ORDER BY id DESC LIMIT 100', [me]) : [],
    query('SELECT entity, entity_id, action, created_at FROM revisions WHERE user_id = ? ORDER BY id DESC LIMIT 8', [me]),
    query('SELECT success, reason, ip, user_agent, created_at FROM login_history WHERE user_id = ? ORDER BY id DESC LIMIT 5', [me]),
  ]);
  const recoveryLeft = readCodes(user).length;
  delete user.recovery_codes; // only the number of codes left leaves the server
  res.json({ user: { ...user, recoveryLeft }, counts, enquiries, activity, signins });
});

router.put('/', async (req, res) => {
  const name = clip(req.body.name, 120);
  if (!name) throw new HttpError(400, 'Enter your name', { name: 'Required' });
  await update('users', req.user.id, { name, job_title: clip(req.body.job_title, 120) || null, location: clip(req.body.location, 120) || null });
  res.json({ ok: true });
});

async function replaceAvatar(req, url) {
  const old = (await one('SELECT avatar FROM users WHERE id = ?', [req.user.id]))?.avatar;
  await update('users', req.user.id, { avatar: url });
  if (old) await unlink(path.join(folder, path.basename(old))).catch(() => {});
}

router.post('/avatar', upload.single('file'), async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Choose a picture');
  let output;
  try {
    // Re-encoding strips metadata (including GPS) and rejects anything that is not an image.
    output = await sharp(req.file.buffer, { limitInputPixels: 60e6 }).rotate().resize(320, 320, { fit: 'cover' }).webp({ quality: 82 }).toBuffer();
  } catch {
    throw new HttpError(400, 'That file is not a supported image');
  }
  const file = `${req.user.id}-${token(6)}.webp`;
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, file), output);
  await replaceAvatar(req, `/uploads/avatars/${file}`);
  res.status(201).json({ avatar: `/uploads/avatars/${file}` });
});

router.delete('/avatar', async (req, res) => {
  await replaceAvatar(req, null);
  res.json({ ok: true });
});

// New recovery codes replace the old ones. The password is asked again, so an unattended screen is not enough.
router.post('/recovery-codes', limiter(5, 15), async (req, res) => {
  const user = await one('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
  if (!(await verify(user.password_hash, String(req.body.password || '')))) throw new HttpError(400, 'Password is incorrect', { password: 'Incorrect' });
  const codes = makeRecoveryCodes();
  await update('users', req.user.id, { recovery_codes: codes.stored });
  await alert('recovery_codes', { title: `${req.user.name} made new recovery codes`, body: 'Their old recovery codes no longer work.', link: '/admin/security', actor: req.user, req, meta: { Account: req.user.email } });
  res.json({ codes: codes.plain });
});

router.post('/sessions/sign-out-others', async (req, res) => {
  await query('UPDATE sessions SET revoked_at = UTC_TIMESTAMP() WHERE user_id = ? AND id <> ? AND revoked_at IS NULL', [req.user.id, req.user.session_id]);
  res.json({ ok: true });
});

export default router;

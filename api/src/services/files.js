// Every upload goes through here. Pictures become WebP in two sizes (location data removed), videos become WebM
// (plus an MP4 copy for older iPhones) in the background, and PDFs and office documents are stored as they are.
// What a file is decided from its first bytes, not from its name.
import { spawn } from 'node:child_process';
import { mkdir, open, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { config } from '../config.js';
import { insert, one, query, update } from '../db.js';
import { clip, HttpError, slugify, token } from '../lib/util.js';

sharp.cache(false);
sharp.concurrency(1);

const MEDIA = () => path.join(config.uploadDir, 'media');
const FILES = () => path.join(config.uploadDir, 'files');
export const INCOMING = () => path.join(config.uploadDir, '.incoming');

let ffmpegPath = process.env.FFMPEG_PATH || '';
async function ffmpeg() {
  if (!ffmpegPath) ffmpegPath = (await import('ffmpeg-static').then((m) => m.default).catch(() => null)) || 'ffmpeg';
  return ffmpegPath;
}

const DOCUMENTS = { docx: 'Word document', doc: 'Word document', xlsx: 'Excel sheet', xls: 'Excel sheet', pptx: 'PowerPoint', csv: 'CSV', txt: 'Text', dwg: 'AutoCAD drawing', dxf: 'AutoCAD drawing', zip: 'ZIP archive' };
export const KINDS = ['image', 'video', 'pdf', 'document'];

async function head(file, bytes = 16) {
  const handle = await open(file, 'r');
  try {
    const buffer = Buffer.alloc(bytes);
    await handle.read(buffer, 0, bytes, 0);
    return buffer;
  } finally { await handle.close(); }
}

/** image, video, pdf, document, or null when the file is not allowed. */
export function sniff(start, name) {
  const ext = path.extname(name || '').slice(1).toLowerCase();
  const ascii = start.toString('latin1');
  if (ascii.startsWith('%PDF')) return 'pdf';
  if (ascii.slice(4, 8) === 'ftyp') return /^(heic|heix|mif1|avif)/.test(ascii.slice(8, 12)) ? 'image' : 'video';
  if (start[0] === 0x1a && start[1] === 0x45 && start[2] === 0xdf && start[3] === 0xa3) return 'video'; // WebM, MKV
  if (ascii.startsWith('RIFF') && ascii.slice(8, 11) === 'AVI') return 'video';
  if (ascii.startsWith('RIFF') && ascii.slice(8, 12) === 'WEBP') return 'image';
  if (start[0] === 0xff && start[1] === 0xd8) return 'image';
  if (ascii.startsWith('\x89PNG') || ascii.startsWith('GIF8') || ascii.startsWith('II*\0') || ascii.startsWith('MM\0*')) return 'image';
  if (DOCUMENTS[ext] && !/^\s*</.test(ascii)) return 'document'; // never HTML or SVG: they could run scripts
  return null;
}

const baseName = (name) => `${slugify(path.parse(name || 'file').name).slice(0, 60) || 'file'}-${token(4)}`;

/** WebP at 640, 1280, 1920 and 2560 wide, so photos stay sharp on wide and high-density screens (and 2400 when
 *  `large`, for floor plans). Sizes wider than the original are not made: a picture is never enlarged. */
export async function saveImageBuffer(source, name, alt, userId, { large = false } = {}) {
  const base = baseName(name);
  await mkdir(MEDIA(), { recursive: true });
  let size = 0;
  try {
    const original = (await sharp(source, { limitInputPixels: 80e6, sequentialRead: true }).rotate().metadata()).width || 0;
    const widths = [640, 1280, ...[1920, 2560].filter((w) => original > 1280 && (w === 1920 || original >= w)), ...(large ? [2400] : [])];
    for (const width of widths) {
      const file = path.join(MEDIA(), `${base}-${width}.webp`);
      await sharp(source, { limitInputPixels: 80e6, sequentialRead: true }).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: width > 1280 ? 82 : 78 }).toFile(file);
      if (width === 1280) size = (await stat(file)).size;
    }
  } catch { throw new HttpError(400, 'That file is not a supported image'); }
  const url = `/uploads/media/${base}-1280.webp`;
  const id = await insert('media', { filename: `${base}.webp`, url, alt: clip(alt, 300), title: clip(alt, 200), mime: 'image/webp', size, uploaded_by: userId || null, kind: 'image', status: 'ready' });
  return { id, url, alt: clip(alt, 300), title: clip(alt, 200), kind: 'image', status: 'ready', large: large ? url.replace('-1280.webp', '-2400.webp') : undefined };
}

/** Stores a file multer saved to the incoming folder. Removes it afterwards in every case. */
export async function saveUpload(file, { alt, userId, large = false } = {}) {
  try {
    const kind = sniff(await head(file.path), file.originalname);
    if (!kind) throw new HttpError(400, 'That type of file is not accepted. Upload a picture, a video, a PDF or an office document.');
    const label = clip(alt, 300) || path.parse(file.originalname).name.replace(/[-_]+/g, ' ');
    if (kind === 'image') {
      if (file.size > 40e6) throw new HttpError(400, 'Pictures can be up to 40 MB');
      return await saveImageBuffer(file.path, file.originalname, label, userId, { large });
    }
    const base = baseName(file.originalname);
    if (kind === 'video') {
      await mkdir(path.join(MEDIA(), 'originals'), { recursive: true });
      const original = path.join(MEDIA(), 'originals', `${base}${path.extname(file.originalname).toLowerCase() || '.video'}`);
      await rename(file.path, original);
      const row = {
        filename: path.basename(original), url: `/uploads/media/${base}.webm`, alt: label, title: clip(label, 200), mime: 'video/webm', size: file.size,
        uploaded_by: userId || null, kind: 'video', status: 'processing', poster: `/uploads/media/${base}-poster.webp`, fallback: `/uploads/media/${base}.mp4`,
      };
      const id = await insert('media', row);
      queueVideo(id);
      return { id, ...row };
    }
    const ext = kind === 'pdf' ? 'pdf' : path.extname(file.originalname).slice(1).toLowerCase();
    await mkdir(FILES(), { recursive: true });
    await rename(file.path, path.join(FILES(), `${base}.${ext}`));
    const url = `/uploads/files/${base}.${ext}`;
    const id = await insert('media', { filename: `${base}.${ext}`, url, alt: label, title: clip(label, 200), mime: kind === 'pdf' ? 'application/pdf' : DOCUMENTS[ext], size: file.size, uploaded_by: userId || null, kind, status: 'ready' });
    return { id, url, alt: label, title: clip(label, 200), kind, status: 'ready', size: file.size };
  } finally {
    await rm(file.path, { force: true });
  }
}

/* ---------- Video conversion, one at a time in the background ---------- */

const waiting = [];
let working = false;

function run(args) {
  return new Promise((resolve, reject) => {
    ffmpeg().then((bin) => {
      const child = spawn(bin, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: ['ignore', 'ignore', 'pipe'] });
      let errors = '';
      child.stderr.on('data', (d) => { errors = (errors + d).slice(-600); });
      child.on('error', reject);
      child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(errors.trim() || `ffmpeg stopped with code ${code}`))));
    });
  });
}

// Small servers (Render's 512 MB) have one or two processors: keep the encoders light.
const THREADS = String(Math.max(1, Math.min(4, Number(process.env.VIDEO_THREADS) || 2)));

async function convert(id) {
  const row = await one('SELECT * FROM media WHERE id = ?', [id]);
  if (!row || row.status !== 'processing') return;
  const original = path.join(MEDIA(), 'originals', row.filename);
  const out = (url) => path.join(config.uploadDir, url.replace(/^\/uploads\//, ''));
  const scale = "scale='min(1280,iw)':-2";
  try {
    await stat(original);
    await run(['-ss', '1', '-i', original, '-frames:v', '1', '-vf', scale, '-f', 'image2', `${out(row.poster)}.png`])
      .catch(() => run(['-i', original, '-frames:v', '1', '-vf', scale, '-f', 'image2', `${out(row.poster)}.png`]));
    await sharp(`${out(row.poster)}.png`).webp({ quality: 78 }).toFile(out(row.poster));
    await rm(`${out(row.poster)}.png`, { force: true });
    await run(['-i', original, '-vf', scale, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '34', '-deadline', 'good', '-cpu-used', '5', '-row-mt', '1',
      '-threads', THREADS, '-c:a', 'libopus', '-b:a', '96k', out(row.url)]);
    await run(['-i', original, '-vf', scale, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
      '-threads', THREADS, '-c:a', 'aac', '-b:a', '128k', out(row.fallback)]);
    const size = (await stat(out(row.url))).size;
    await update('media', id, { status: 'ready', size, error: null });
    await rm(original, { force: true });
  } catch (error) {
    await update('media', id, { status: 'failed', error: clip(error.message, 300) });
  }
}

export function queueVideo(id) {
  waiting.push(id);
  if (working) return;
  working = true;
  (async () => {
    while (waiting.length) await convert(waiting.shift()).catch(() => {});
    working = false;
  })();
}

/** Videos that were still converting when the server stopped are picked up again. */
export async function resumeVideos() {
  const rows = await query("SELECT id FROM media WHERE kind = 'video' AND status = 'processing'").catch(() => []);
  rows.forEach((r) => queueVideo(r.id));
}

/** Removes a file and every size or copy made from it. Only files inside the uploads folder are touched. */
export async function deleteMedia(row) {
  const local = (url) => (url && url.startsWith('/uploads/') && !url.includes('..') ? path.join(config.uploadDir, url.slice('/uploads/'.length)) : null);
  const paths = [local(row.url), local(row.poster), local(row.fallback)];
  if (row.kind === 'image' && row.url.endsWith('-1280.webp')) paths.push(...['-640', '-1920', '-2400', '-2560'].map((w) => local(row.url.replace('-1280.webp', `${w}.webp`))));
  if (row.kind === 'video') paths.push(path.join(MEDIA(), 'originals', row.filename));
  for (const p of paths.filter(Boolean)) await rm(p, { force: true });
  await query('DELETE FROM media WHERE id = ?', [row.id]);
}

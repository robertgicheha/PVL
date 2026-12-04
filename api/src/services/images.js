// Featured images: free pictures from Openverse (openly licensed, allowed for commercial use) and a branded
// picture designed from the article title. Both are saved to the website's media library.
import { lookup } from 'node:dns/promises';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { isIP } from 'node:net';
import path from 'node:path';
import sharp from 'sharp';
import { config } from '../config.js';
import { insert } from '../db.js';
import { clip, HttpError, slugify, token } from '../lib/util.js';

const OPENVERSE = () => config.env.OPENVERSE_API_BASE || 'https://api.openverse.org/v1';

export async function searchImages(query) {
  const q = clip(query, 120);
  if (!q) throw new HttpError(400, 'Type what the picture should show');
  const url = `${OPENVERSE()}/images/?${new URLSearchParams({ q, license_type: 'commercial', mature: 'false', page_size: '16', aspect_ratio: 'wide' })}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'PawilVenturesCMS/1.0' } }).catch(() => null);
  if (!res?.ok) throw new HttpError(502, 'The free picture library did not answer. Try again in a moment.');
  return (await res.json()).results.map((r) => ({
    url: r.url, thumbnail: r.thumbnail || r.url, title: clip(r.title, 120), creator: clip(r.creator, 80),
    license: `${String(r.license || '').toUpperCase()} ${r.license_version || ''}`.trim(), source: r.foreign_landing_url || r.url,
  })).filter((r) => /^https:\/\//.test(r.url));
}

const privateAddress = (ip) => /^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(ip) || /^(::1|::$|f[cd]|fe80|::ffff:)/i.test(ip);

/** Only public https addresses are fetched, so a crafted link cannot reach the server's own network. */
async function download(link) {
  let url = link;
  for (let hop = 0; hop < 4; hop += 1) {
    const u = new URL(url);
    if (u.protocol !== 'https:') throw new HttpError(400, 'Only secure (https) picture addresses are accepted');
    const addresses = isIP(u.hostname) ? [{ address: u.hostname }] : await lookup(u.hostname, { all: true }).catch(() => []);
    if (!addresses.length || addresses.some((a) => privateAddress(a.address))) throw new HttpError(400, 'That picture address is not allowed');
    const res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(30000), headers: { 'user-agent': 'PawilVenturesCMS/1.0' } }).catch(() => null);
    if (!res) break;
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) { url = new URL(res.headers.get('location'), url).href; continue; }
    if (!res.ok || !/^image\//.test(res.headers.get('content-type') || '') || Number(res.headers.get('content-length') || 0) > 15e6) break;
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length > 15e6) break;
    return buffer;
  }
  throw new HttpError(400, 'That picture could not be downloaded. Choose another.');
}

async function store(buffer, name, alt, userId) {
  const base = `${slugify(name).slice(0, 60) || 'image'}-${token(4)}`;
  const folder = path.join(config.uploadDir, 'media');
  await mkdir(folder, { recursive: true });
  let size = 0;
  try {
    for (const width of [640, 1280]) {
      const output = await sharp(buffer, { limitInputPixels: 80e6 }).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
      await writeFile(path.join(folder, `${base}-${width}.webp`), output);
      size = output.length;
    }
  } catch { throw new HttpError(400, 'That file is not a supported image'); }
  const url = `/uploads/media/${base}-1280.webp`;
  await insert('media', { filename: `${base}.webp`, url, alt: clip(alt, 300), mime: 'image/webp', size, uploaded_by: userId || null });
  return { url, alt: clip(alt, 300) };
}

/** Saves a found picture, keeping the photographer and licence in its description. */
export async function importImage({ url, title, creator, license, alt }, userId) {
  const credit = [creator && `Photo: ${creator}`, license].filter(Boolean).join(', ');
  const buffer = await download(String(url || ''));
  return store(buffer, title || 'photo', [clip(alt || title || 'Construction photo', 200), credit && `(${credit})`].filter(Boolean).join(' '), userId);
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function lines(text, max = 28, rows = 4) {
  const out = [''];
  for (const word of String(text).split(/\s+/)) {
    if (out.at(-1) && `${out.at(-1)} ${word}`.length > max) out.push(word);
    else out[out.length - 1] = `${out.at(-1)} ${word}`.trim();
  }
  if (out.length > rows) { out.length = rows; out[rows - 1] = `${out[rows - 1].slice(0, max - 1)}…`; }
  return out;
}

/** A 1280×720 featured picture in the brand colours: the title over a photo from the library, or over a gradient. */
export async function designImage({ title, category, photo }, userId) {
  const heading = clip(title, 160);
  if (!heading) throw new HttpError(400, 'A title is needed to design a picture');
  let base;
  if (photo && /^\/uploads\/media\/[\w.-]+$/.test(photo)) {
    const file = await readFile(path.join(config.uploadDir, 'media', path.basename(photo))).catch(() => null);
    if (file) base = sharp(file).resize(1280, 720, { fit: 'cover' });
  }
  base ||= sharp({ create: { width: 1280, height: 720, channels: 3, background: '#0a2c47' } });
  const text = lines(heading).map((l, i) => `<text x="80" y="${300 + i * 78}" font-family="Poppins, Segoe UI, Arial" font-size="62" font-weight="600" fill="#fff">${esc(l)}</text>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#061c2e" stop-opacity=".96"/><stop offset=".6" stop-color="#0b72b3" stop-opacity=".82"/><stop offset="1" stop-color="#199de9" stop-opacity=".45"/></linearGradient></defs>
    <rect width="1280" height="720" fill="url(#g)"/><circle cx="1180" cy="80" r="260" fill="#199de9" opacity=".18"/><circle cx="1050" cy="660" r="190" fill="#fff" opacity=".07"/>
    <rect x="80" y="150" width="72" height="6" rx="3" fill="#7fc3f3"/>
    <text x="80" y="205" font-family="Poppins, Segoe UI, Arial" font-size="26" letter-spacing="5" fill="#cfe9fb">${esc(clip(category || 'Pawil Ventures', 40).toUpperCase())}</text>
    ${text}
    <text x="80" y="660" font-family="Poppins, Segoe UI, Arial" font-size="28" fill="#fff">Pawil Ventures · Construction and waterproofing</text></svg>`;
  const buffer = await base.composite([{ input: Buffer.from(svg) }]).png().toBuffer();
  return store(buffer, heading, `${heading} - Pawil Ventures`, userId);
}

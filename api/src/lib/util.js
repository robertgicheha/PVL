import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import sanitizeHtml from 'sanitize-html';
import { config } from '../config.js';

export class HttpError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export const sha256 = (value) => createHash('sha256').update(String(value)).digest('hex');
export const token = (bytes = 24) => randomBytes(bytes).toString('hex');

export function encrypt(buffer, key = config.dataKey) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(buffer), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]);
}

export function decrypt(buffer, key = config.dataKey) {
  const decipher = createDecipheriv('aes-256-gcm', key, buffer.subarray(0, 12));
  decipher.setAuthTag(buffer.subarray(12, 28));
  return Buffer.concat([decipher.update(buffer.subarray(28)), decipher.final()]);
}

export const clip = (value, max) => (value == null ? '' : String(value).trim().slice(0, max));

export function slugify(value) {
  return String(value).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 180);
}

/** Kenyan numbers are normalised to 2547XXXXXXXX / 2541XXXXXXXX. */
export function normalisePhone(value) {
  let digits = String(value || '').replace(/[^\d+]/g, '');
  const international = digits.startsWith('+');
  digits = digits.replace(/\+/g, '');
  if (!international && /^0[17]\d{8}$/.test(digits)) digits = `254${digits.slice(1)}`;
  else if (!international && /^[17]\d{8}$/.test(digits)) digits = `254${digits}`;
  return /^\d{9,15}$/.test(digits) ? digits : null;
}

export const isEmail = (value) => /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]{2,}$/.test(value);

/** HTML from the visual page builder: layout classes and styles are kept; scripts, forms and event handlers are not. */
export function cleanBuilderHtml(html, { keepH1 = false } = {}) {
  return sanitizeHtml(String(html || ''), {
    allowedTags: [...(keepH1 ? ['h1'] : []), 'div', 'section', 'article', 'header', 'footer', 'span', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'ul', 'ol', 'li', 'a', 'strong', 'em', 'b', 'i', 'u', 's',
      'blockquote', 'pre', 'code', 'hr', 'br', 'img', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'iframe',
      'main', 'nav', 'aside', 'dl', 'dt', 'dd', 'details', 'summary', 'small', 'time', 'label', 'button',
      'svg', 'g', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon', 'defs', 'lineargradient', 'radialgradient', 'stop', 'title'],
    allowedAttributes: {
      '*': ['class', 'style', 'id', 'title', 'role', 'data-*', 'aria-*'],
      a: ['href', 'rel', 'target'], img: ['src', 'srcset', 'sizes', 'alt', 'loading', 'width', 'height'], button: ['type'], time: ['datetime'],
      svg: ['viewbox', 'viewBox', 'width', 'height', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'preserveaspectratio', 'preserveAspectRatio', 'xmlns'],
      path: ['d', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'opacity'], circle: ['cx', 'cy', 'r', 'fill', 'stroke', 'stroke-width', 'opacity'],
      ellipse: ['cx', 'cy', 'rx', 'ry', 'fill'], rect: ['x', 'y', 'width', 'height', 'rx', 'fill', 'opacity'], line: ['x1', 'y1', 'x2', 'y2', 'stroke', 'stroke-width'],
      polyline: ['points', 'fill', 'stroke'], polygon: ['points', 'fill', 'stroke'], g: ['fill', 'stroke', 'stroke-width', 'opacity', 'transform'],
      lineargradient: ['x1', 'y1', 'x2', 'y2'], radialgradient: ['cx', 'cy', 'r'], stop: ['offset', 'stop-color', 'stop-opacity'], th: ['colspan', 'rowspan'], td: ['colspan', 'rowspan'],
      iframe: ['src', 'width', 'height', 'allow', 'allowfullscreen', 'frameborder', 'loading', 'referrerpolicy'],
    },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    // The builder's empty picture boxes are inline images. Browsers never run script from an <img>.
    allowedSchemesByTag: { img: ['http', 'https', 'data'] },
    allowedIframeHostnames: ['www.youtube.com', 'www.youtube-nocookie.com'],
    allowIframeRelativeUrls: false,
    // One H1 per page: where the page banner holds it, others become H2.
    transformTags: keepH1 ? {} : { h1: 'h2' },
  });
}

export function cleanHtml(html) {
  return sanitizeHtml(String(html || ''), {
    allowedTags: ['h2', 'h3', 'h4', 'p', 'ul', 'ol', 'li', 'a', 'strong', 'em', 'b', 'i', 'blockquote',
      'table', 'thead', 'tbody', 'tr', 'th', 'td', 'br', 'img', 'figure', 'figcaption'],
    allowedAttributes: { a: ['href', 'title', 'rel', 'target'], img: ['src', 'alt', 'loading', 'width', 'height'] },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    // One H1 per page: the title is the H1, so body H1s become H2s.
    transformTags: { h1: 'h2' },
  });
}

/** UTC "YYYY-MM-DD HH:MM:SS" for MySQL. */
export const sqlDate = (date = new Date()) => new Date(date).toISOString().slice(0, 19).replace('T', ' ');

/** Kenya has no daylight saving: East Africa Time is always UTC+3. */
export const formatEAT = (date) => new Intl.DateTimeFormat('en-KE', {
  timeZone: 'Africa/Nairobi', weekday: 'short', day: 'numeric', month: 'short',
  year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true,
}).format(new Date(date));

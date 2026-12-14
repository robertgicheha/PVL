import { cleanHtml, clip, HttpError, normalisePhone, slugify, sqlDate } from './util.js';

// Projects live at the top level (/olympic-energy-office), so they cannot take the address of a page.
export const RESERVED = new Set(['about', 'why-choose-us', 'industries', 'testimonials', 'services', 'locations', 'projects', 'blog', 'contact',
  'get-a-quote', 'book-a-visit', 'cost-estimator', 'company-profile', 'faq', 'privacy', 'terms', 'sitemap', 'team', 'downloads', 'admin', 'pvl',
  'p', 'newsletter', 'api', 'uploads', 'brand', 'assets', 'llms', 'robots', 'search', 'home', 'index']);

const upload = (v) => { const s = clip(v, 300); return s.startsWith('/uploads/') ? s : ''; };
const pct = (v) => Math.min(100, Math.max(0, Math.round(Number(v) * 10) / 10 || 0));

/** The floor plan studio: the drawing, the pictures and video made from it, and the room labels. */
export function cleanPlan(raw) {
  const p = raw && typeof raw === 'object' ? raw : {};
  return JSON.stringify({
    file: upload(p.file), drawing: upload(p.drawing), render: upload(p.render), view3d: upload(p.view3d),
    video: upload(p.video), videoMp4: upload(p.videoMp4), poster: upload(p.poster),
    wall: Math.min(40, Math.max(1, Number(p.wall) || 6)), threshold: Math.min(250, Math.max(20, Number(p.threshold) || 150)),
    height: Math.min(120, Math.max(4, Number(p.height) || 36)),
    rooms: (Array.isArray(p.rooms) ? p.rooms : []).slice(0, 30).map((r) => ({ label: clip(r?.label, 40), note: clip(r?.note, 40), x: pct(r?.x), y: pct(r?.y) })).filter((r) => r.label),
    facts: (Array.isArray(p.facts) ? p.facts : []).slice(0, 12).map((f) => ({ label: clip(f?.label, 40), value: clip(f?.value, 60) })).filter((f) => f.label && f.value),
  });
}

/** Turns a dashboard form submission into a safe database record, or throws with field errors. */
export function buildRecord(resource, body) {
  const record = {};
  const errors = {};
  for (const field of resource.fields) {
    const raw = body[field.name];
    let value;
    switch (field.type) {
      case 'richtext': value = cleanHtml(clip(raw, field.max)); break;
      case 'number': value = Number.isFinite(Number(raw)) ? Math.trunc(Number(raw)) : 0; if (field.max !== undefined) value = Math.min(field.max, Math.max(field.min ?? 0, value)); break;
      case 'decimal': value = Number.isFinite(Number(raw)) ? Math.round(Number(raw) * 100) / 100 : 0; if (field.max !== undefined) value = Math.min(field.max, Math.max(field.min ?? 0, value)); break;
      case 'boolean': value = raw ? 1 : 0; break;
      case 'select': value = field.options.includes(raw) ? raw : field.options[0]; break;
      case 'datetime':
        value = raw && !Number.isNaN(Date.parse(raw)) ? sqlDate(raw) : null;
        break;
      case 'relation':
        value = raw === '' || raw == null ? null : field.valueKey === 'id' ? Number(raw) || null : clip(raw, 190);
        break;
      case 'phone':
        value = raw ? normalisePhone(raw) : '';
        if (raw && !value) errors[field.name] = 'Enter a valid phone number';
        break;
      case 'faqs':
        value = JSON.stringify((Array.isArray(raw) ? raw : [])
          .map((f) => ({ question: clip(f?.question, 300), answer: clip(f?.answer, 4000) }))
          .filter((f) => f.question && f.answer));
        break;
      case 'gallery':
        value = JSON.stringify((Array.isArray(raw) ? raw : []).map((u) => clip(u, 300))
          .filter((u) => u.startsWith('/uploads/')));
        break;
      case 'files':
        value = JSON.stringify((Array.isArray(raw) ? raw : []).slice(0, 30)
          .map((f) => ({ url: clip(f?.url, 300), title: clip(f?.title, 160), kind: clip(f?.kind, 12), size: Number(f?.size) || 0 }))
          .filter((f) => f.url.startsWith('/uploads/') && f.title));
        break;
      case 'file':
        value = clip(raw, field.max || 300);
        if (value && !value.startsWith('/uploads/')) errors[field.name] = 'Upload the file here or choose it from the file manager';
        break;
      case 'plan': value = cleanPlan(raw); break;
      default: value = clip(raw, field.max || 190);
    }
    if (field.required && !value && value !== 0) errors[field.name] = `${field.label} is required`;
    // Only local paths: stops open redirects and protocol-relative URLs.
    if (field.path && value && !/^\/(?![/\\])[^\s]*$/.test(value)) errors[field.name] = 'Must be a path such as /about';
    if (field.name === 'canonical_url' && value && !/^(https:\/\/|\/(?!\/))\S*$/.test(value)) errors[field.name] = 'Start with https:// or /';
    if (field.name === 'source_url' && value && !/^https?:\/\//i.test(value)) errors[field.name] = 'Must start with https://';
    record[field.name] = value;
  }
  if ('slug' in record) {
    record.slug = slugify(record.slug || record.title || record.name || '');
    if (!record.slug) errors.slug = 'A URL slug is required';
    else if (resource.rootSlug && RESERVED.has(record.slug)) errors.slug = `"${record.slug}" is already a page of the website. Choose another address.`;
  }
  if (record.image && 'image_alt' in record && !record.image_alt) {
    errors.image_alt = 'Describe the image for screen readers and search engines';
  }
  if (record.hero_image && !record.hero_image_alt) errors.hero_image_alt = 'Describe the image for screen readers and search engines';
  if ('author_id' in record && !record.author_id) record.author_id = null;
  // Floor area is worked out from length × width when both are given; otherwise the typed size text is kept.
  if ('length_m' in record && 'width_m' in record && record.length_m > 0 && record.width_m > 0) {
    record.size_area = `${Math.round(record.length_m * record.width_m * 10) / 10} m²`;
  }
  if ('publish_at' in record && !record.publish_at && record.status === 'published') record.publish_at = sqlDate();
  if (Object.keys(errors).length) throw new HttpError(400, 'Please check the highlighted fields', errors);
  return record;
}

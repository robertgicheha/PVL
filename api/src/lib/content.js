import { cleanHtml, clip, HttpError, normalisePhone, slugify, sqlDate } from './util.js';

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
  }
  if (record.image && 'image_alt' in record && !record.image_alt) {
    errors.image_alt = 'Describe the image for screen readers and search engines';
  }
  if (record.hero_image && !record.hero_image_alt) errors.hero_image_alt = 'Describe the image for screen readers and search engines';
  if ('author_id' in record && !record.author_id) record.author_id = null;
  if ('publish_at' in record && !record.publish_at && record.status === 'published') record.publish_at = sqlDate();
  if (Object.keys(errors).length) throw new HttpError(400, 'Please check the highlighted fields', errors);
  return record;
}

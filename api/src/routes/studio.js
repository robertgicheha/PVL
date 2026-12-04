// Writing help and pictures for staff: AI text (ChatGPT, Gemini or Claude), free pictures, designed pictures,
// and bulk planning of blog posts.
import { Router } from 'express';
import { insert, one, query, update } from '../db.js';
import { limiter, requireRole } from '../middleware.js';
import { cleanHtml, clip, HttpError, slugify, sqlDate } from '../lib/util.js';
import { assist, engines, suggestTopics, writeArticle } from '../services/ai.js';
import { linkTargets, prepareRow } from '../services/blog.js';
import { designImage, importImage, searchImages } from '../services/images.js';

const router = Router();
const writers = requireRole('editor', 'sales');
const editor = requireRole('editor');

router.get('/ai/engines', writers, async (req, res) => res.json(await engines()));
router.post('/ai/write', writers, limiter(60, 10), async (req, res) => res.json(await assist(req.body)));

router.get('/images', editor, limiter(60, 10), async (req, res) => res.json(await searchImages(req.query.q)));
router.post('/images/import', editor, limiter(60, 10), async (req, res) => res.status(201).json(await importImage(req.body, req.user.id)));
router.post('/images/design', editor, limiter(80, 10), async (req, res) => res.status(201).json(await designImage(req.body, req.user.id)));

/* ---------- Bulk blog scheduling ---------- */

/** `count` publishing times spread evenly from `start` over `months`, on weekdays, at `hour` (East Africa Time). */
export function spreadDates(count, start, months, hour) {
  const first = new Date(`${start}T00:00:00Z`);
  const end = new Date(first); end.setUTCMonth(end.getUTCMonth() + months);
  const step = (end - first) / Math.max(1, count);
  const used = new Set();
  return Array.from({ length: count }, (_, i) => {
    const day = new Date(first.getTime() + i * step);
    day.setUTCHours(0, 0, 0, 0);
    while (day.getUTCDay() === 0 || day.getUTCDay() === 6 || used.has(day.getTime())) day.setUTCDate(day.getUTCDate() + 1);
    used.add(day.getTime());
    return new Date(day.getTime() + (hour - 3) * 3600000).toISOString();
  });
}

const planInput = (body) => ({
  start: /^\d{4}-\d{2}-\d{2}$/.test(body.start || '') ? body.start : new Date(Date.now() + 86400000).toISOString().slice(0, 10),
  months: Math.min(12, Math.max(1, Number(body.months) || 1)),
  hour: Math.min(20, Math.max(5, Number(body.hour) || 9)),
});

// Ideas with dates, for staff to look over. Nothing is saved here.
router.post('/bulk/ideas', editor, limiter(20, 10), async (req, res) => {
  const { start, months, hour } = planInput(req.body);
  const typed = String(req.body.titles || '').split('\n').map((t) => clip(t, 250)).filter(Boolean).slice(0, 120);
  let ideas = typed.map((title) => ({ title }));
  if (!ideas.length) {
    const count = Math.min(120, Math.max(1, Number(req.body.count) || 8));
    const existing = (await query('SELECT title FROM blog_plan WHERE title IS NOT NULL UNION SELECT title FROM posts')).map((r) => r.title);
    // The AI is asked for a dozen at a time, which keeps each reply short enough to read reliably.
    for (let tries = 0; ideas.length < count && tries < 14; tries += 1) {
      const batch = await suggestTopics(Math.min(12, count - ideas.length), [...existing, ...ideas.map((i) => i.title)], { theme: req.body.theme, engine: req.body.engine });
      const fresh = batch.filter((t) => t?.title && !ideas.some((i) => i.title.toLowerCase() === t.title.toLowerCase()));
      if (!fresh.length) break;
      ideas.push(...fresh);
    }
    ideas = ideas.slice(0, count);
  }
  if (!ideas.length) throw new HttpError(502, 'No ideas came back. Try again, or type your own titles.');
  const dates = spreadDates(ideas.length, start, months, hour);
  res.json(ideas.map((t, i) => ({
    title: clip(t.title, 250), category: clip(t.category || req.body.category || 'Construction', 100), tags: clip(t.tags, 400), description: clip(t.description, 155),
    outline: Array.isArray(t.outline) ? t.outline.join('\n') : clip(t.outline, 3000), service_slug: clip(t.service_slug, 190), slot_at: dates[i],
  })));
});

// Puts the approved ideas into the plan, each on its own date.
router.post('/bulk/save', editor, limiter(10, 10), async (req, res) => {
  const items = (Array.isArray(req.body.items) ? req.body.items : []).slice(0, 120);
  const imageMode = ['design', 'photo', 'none'].includes(req.body.imageMode) ? req.body.imageMode : 'design';
  let { seq } = await one('SELECT COALESCE(MAX(seq), 0) AS seq FROM blog_plan');
  const ids = [];
  for (const item of items) {
    const title = clip(item.title, 250);
    const at = new Date(item.slot_at);
    if (!title || Number.isNaN(at.getTime())) continue;
    let slug = slugify(title) || 'post';
    for (let n = 2; await one('SELECT id FROM blog_plan WHERE slug = ? UNION SELECT id FROM posts WHERE slug = ?', [slug, slug]); n += 1) slug = `${slugify(title)}-${n}`;
    seq += 1;
    ids.push(await insert('blog_plan', {
      seq, slot_at: sqlDate(at), fixed: 1, image_mode: imageMode, title, slug, category: clip(item.category, 100) || null, tags: clip(item.tags, 400) || null,
      description: clip(item.description, 155) || null, outline: clip(item.outline, 3000) || null, service_slug: clip(item.service_slug, 190) || null,
      image: clip(item.image, 300) || null, image_alt: item.image ? clip(item.image_alt || title, 300) : null, status: 'planned',
    }));
  }
  if (!ids.length) throw new HttpError(400, 'Nothing to schedule: each post needs a title and a date');
  res.status(201).json({ ids });
});

router.get('/bulk/queue', editor, async (req, res) => {
  res.json(await query(`SELECT b.id, b.slot_at, b.title, b.slug, b.category, b.description, b.image, b.status, b.post_id, b.error,
    (b.body IS NOT NULL AND b.body <> '') AS has_body FROM blog_plan b WHERE b.fixed = 1 ORDER BY b.slot_at, b.id`));
});

// Writes the article and keeps it with the plan item, so it can be read before it is scheduled.
router.post('/bulk/:id/preview', editor, limiter(80, 10), async (req, res) => {
  const row = await one('SELECT * FROM blog_plan WHERE id = ?', [Number(req.params.id) || 0]);
  if (!row) throw new HttpError(404, 'Not found');
  let body = row.body;
  if (!body || req.body.rewrite) {
    const links = (await linkTargets(row.service_slug)).map((t) => ({ url: t.url, label: t.label })).slice(0, 14);
    body = cleanHtml(await writeArticle({ title: row.title, keyword: row.title, description: row.description, outline: row.outline, category: row.category, links, engine: req.body.engine }));
    await update('blog_plan', row.id, { body, status: row.post_id ? row.status : 'planned', error: null });
  }
  res.json({ ...row, body });
});

// Creates the post now, dated for its slot. The website shows it only from that date.
router.post('/bulk/:id/schedule', editor, limiter(80, 10), async (req, res) => {
  res.json({ postId: await prepareRow(Number(req.params.id) || 0, { approve: true }) });
});

export default router;

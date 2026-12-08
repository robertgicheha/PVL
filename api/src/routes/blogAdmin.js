// Dashboard API for the automated blog scheduler.
import { Router } from 'express';
import { insert, one, query, update } from '../db.js';
import { limiter, requireRole } from '../middleware.js';
import { cleanHtml, clip, HttpError, slugify, sqlDate } from '../lib/util.js';
import { suggestTopics } from '../services/ai.js';
import { assignSlots, extendPlan, planOverview, prepareRow, runBlogPoster, saveSchedule } from '../services/blog.js';
import { alert } from '../services/alerts.js';

const router = Router();
router.use(requireRole('editor'));
const id = (req) => Number.parseInt(req.params.id, 10) || 0;
const found = (row) => { if (!row) throw new HttpError(404, 'Item not found'); return row; };

router.get('/plan', async (req, res) => res.json(await planOverview()));

router.get('/plan/:id', async (req, res) => res.json(found(await one('SELECT * FROM blog_plan WHERE id = ?', [id(req)]))));

// The posting schedule and how many articles are planned are the admin's settings: editors see them but cannot change them.
const adminOnly = requireRole();

router.put('/schedule', adminOnly, async (req, res) => {
  const schedule = await saveSchedule(req.body);
  const result = req.body.reschedule ? await assignSlots() : null;
  await alert('blog_schedule', { title: `${req.user.name} changed the blog posting schedule`, body: `Automatic posting is ${schedule?.enabled ? 'on' : 'off'}.${result ? ' Planned posts were given new dates.' : ''}`, link: '/admin/blog-scheduler', meta: { By: req.user.name, 'Automatic posting': schedule?.enabled ? 'On' : 'Off', Mode: schedule?.mode }, actor: req.user, req });
  res.json({ schedule, result });
});

router.post('/reschedule', adminOnly, async (req, res) => {
  const result = await assignSlots();
  await alert('blog_schedule', { title: `${req.user.name} gave the planned blog posts new dates`, link: '/admin/blog-scheduler', meta: { By: req.user.name }, actor: req.user, req });
  res.json(result);
});

router.post('/extend', adminOnly, async (req, res) => {
  const added = await extendPlan(Math.min(36, Number(req.body.months) || 12));
  await assignSlots();
  await alert('blog_scheduled', { title: `${req.user.name} planned ${added} more blog posts`, body: 'The new posts were added to the plan and given dates.', link: '/admin/blog-scheduler', meta: { By: req.user.name, 'Posts added': added }, actor: req.user, req });
  res.json({ added });
});

function rowData(body) {
  const title = clip(body.title, 250);
  const data = {
    title: title || null, slug: slugify(body.slug || title) || null, category: clip(body.category, 100) || null,
    tags: clip(body.tags, 400) || null, service_slug: clip(body.service_slug, 190) || null,
    description: clip(body.description, 155) || null, outline: clip(body.outline, 3000) || null,
    body: body.body ? cleanHtml(clip(body.body, 200000)) : null, image: clip(body.image, 300) || null,
    image_alt: clip(body.image_alt, 300) || null, note: clip(body.note, 300) || null,
  };
  if (body.slot_at) {
    const at = new Date(body.slot_at);
    if (Number.isNaN(at.getTime())) throw new HttpError(400, 'Choose a valid date and time', { slot_at: 'Invalid' });
    data.slot_at = sqlDate(at);
  }
  if (data.image && !data.image_alt) throw new HttpError(400, 'Describe the featured image', { image_alt: 'Required' });
  return data;
}

router.post('/plan', async (req, res) => {
  const data = rowData(req.body);
  if (!data.title) throw new HttpError(400, 'Enter a title', { title: 'Required' });
  const { seq } = await one('SELECT COALESCE(MAX(seq), 0) AS seq FROM blog_plan');
  const rowId = await insert('blog_plan', { ...data, seq: seq + 1, status: 'planned' });
  await assignSlots();
  res.status(201).json({ id: rowId });
});

router.put('/plan/:id', async (req, res) => {
  const row = found(await one('SELECT * FROM blog_plan WHERE id = ?', [id(req)]));
  if (row.status === 'generating') throw new HttpError(409, 'This item is being written right now');
  const data = rowData(req.body);
  if (row.post_id) { delete data.body; delete data.slug; } // once the post exists, edit the post itself
  if (data.title && row.status === 'needs_topic') data.status = 'planned';
  await update('blog_plan', row.id, { ...data, ...(row.status === 'failed' ? { status: 'planned', attempts: 0, error: null } : {}) });
  res.json({ ok: true });
});

router.delete('/plan/:id', async (req, res) => {
  const row = found(await one('SELECT post_id FROM blog_plan WHERE id = ?', [id(req)]));
  if (row.post_id) throw new HttpError(400, 'A post was already created. Skip it instead, or delete the post first.');
  await query('DELETE FROM blog_plan WHERE id = ?', [id(req)]);
  res.json({ ok: true });
});

router.post('/plan/:id/skip', async (req, res) => {
  const row = found(await one('SELECT status, post_id FROM blog_plan WHERE id = ?', [id(req)]));
  if (row.post_id) throw new HttpError(400, 'A post exists for this slot. Change the post instead.');
  await query("UPDATE blog_plan SET status = ? WHERE id = ?", [req.body.undo ? 'planned' : 'skipped', id(req)]);
  res.json({ ok: true });
});

// Writes the article now (AI or the pasted text) and schedules it. Can take a minute.
router.post('/plan/:id/generate', limiter(20, 10), async (req, res) => {
  const postId = await prepareRow(id(req), { force: Boolean(req.body.publishNow) });
  res.json({ postId });
});

router.post('/plan/:id/approve', async (req, res) => {
  const row = found(await one('SELECT post_id FROM blog_plan WHERE id = ?', [id(req)]));
  if (!row.post_id) throw new HttpError(400, 'No post to approve yet');
  await query("UPDATE posts SET status = 'published', publish_at = GREATEST(publish_at, UTC_TIMESTAMP()) WHERE id = ?", [row.post_id]);
  res.json({ ok: true });
});

router.post('/topics', limiter(10, 10), async (req, res) => {
  const empty = await query("SELECT id FROM blog_plan WHERE status = 'needs_topic' ORDER BY slot_at LIMIT 12");
  if (!empty.length) throw new HttpError(400, 'There are no empty slots. Extend the plan first.');
  const existing = (await query('SELECT title FROM blog_plan WHERE title IS NOT NULL UNION SELECT title FROM posts')).map((r) => r.title);
  const topics = await suggestTopics(empty.length, existing, { engine: req.body?.engine });
  let filled = 0;
  for (const [index, row] of empty.entries()) {
    const t = topics[index];
    if (!t?.title) continue;
    const slug = slugify(t.slug || t.title);
    if (await one('SELECT id FROM blog_plan WHERE slug = ? UNION SELECT id FROM posts WHERE slug = ?', [slug, slug])) continue;
    await update('blog_plan', row.id, {
      title: clip(t.title, 250), slug, category: clip(t.category, 100), tags: clip(t.tags, 400), description: clip(t.description, 155),
      outline: Array.isArray(t.outline) ? clip(t.outline.join('\n'), 3000) : null,
      service_slug: clip(t.service_slug, 190) || null, status: 'planned',
    });
    filled += 1;
  }
  res.json({ filled });
});

router.post('/run', limiter(10, 10), async (req, res) => {
  await runBlogPoster();
  res.json({ ok: true });
});

export default router;

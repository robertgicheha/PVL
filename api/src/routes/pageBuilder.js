// Pages designed in the visual page builder. The design is stored beside the ordinary page record, so the banner,
// address, SEO fields and change history keep working as before.
import { Router } from 'express';
import { insert, one, query, update } from '../db.js';
import { requireRole } from '../middleware.js';
import { cleanBuilderHtml, clip, HttpError, slugify } from '../lib/util.js';

const router = Router();
router.use(requireRole('editor'));

// The home page has its own file (web/src/views/Home.vue), so it is not offered here.
const find = async (req) => {
  const page = await one("SELECT * FROM pages WHERE id = ? AND slug <> 'home'", [Number.parseInt(req.params.id, 10) || 0]);
  if (!page) throw new HttpError(404, 'Page not found');
  return page;
};
const revise = (req, pageId, action, data) => insert('revisions', { entity: 'pages', entity_id: pageId, user_id: req.user.id, action, data: JSON.stringify(data) });

router.get('/', async (req, res) => {
  res.json(await query(`SELECT id, title, slug, status, hero_image, updated_at, builder_html IS NOT NULL AS designed
    FROM pages WHERE slug <> 'home' ORDER BY updated_at DESC`));
});

router.post('/', async (req, res) => {
  const title = clip(req.body.title, 190);
  const slug = slugify(req.body.slug || title);
  if (!title || !slug) throw new HttpError(400, 'Give the page a title');
  const id = await insert('pages', { title, slug, status: 'draft' });
  await revise(req, id, 'create', { title, slug });
  res.status(201).json({ id });
});

// ── Designs made from a page of the website, kept by its address ──
const address = (value) => {
  const p = clip(value, 190);
  if (!/^\/(?![\/])[a-z0-9\-/]*$/i.test(p) || /^\/(admin|pvl|api|uploads|newsletter)(\/|$)/i.test(p)) throw new HttpError(400, 'Only pages of the public website can be designed');
  return p.length > 1 ? p.replace(/\/+$/, '') : '/';
};
router.get('/designs', async (req, res) => {
  res.json(await query('SELECT path, title, html IS NOT NULL AS live, draft IS NOT NULL AS has_draft, updated_at FROM page_designs ORDER BY updated_at DESC'));
});
router.get('/design', async (req, res) => {
  res.json((await one('SELECT path, title, html, draft FROM page_designs WHERE path = ?', [address(req.query.path)])) || null);
});
router.put('/design', async (req, res) => {
  const path = address(req.body.path);
  const html = cleanBuilderHtml(req.body.html, { keepH1: true });
  if (!html.includes('<section')) throw new HttpError(400, 'The design is empty');
  if (html.length > 3_000_000) throw new HttpError(400, 'This page is too large. Use pictures from the media library instead of pasted images.');
  const before = await one('SELECT html, draft FROM page_designs WHERE path = ?', [path]);
  const publish = req.body.publish === true;
  await query(`INSERT INTO page_designs (path, title, html, draft, updated_by) VALUES (?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE title = VALUES(title), html = VALUES(html), draft = VALUES(draft), updated_by = VALUES(updated_by)`,
  [path, clip(req.body.title, 250), publish ? html : before?.html || null, publish ? null : html, req.user.id]);
  await revise(req, 0, 'update', { design: path, html: before?.html || null });
  res.json({ ok: true });
});
// Removes the design, so that the page shows as it is built in the website's own files again.
router.delete('/design', async (req, res) => {
  await query('DELETE FROM page_designs WHERE path = ?', [address(req.query.path)]);
  res.json({ ok: true });
});

router.get('/:id', async (req, res) => res.json(await find(req)));

router.put('/:id', async (req, res) => {
  const page = await find(req);
  const changes = {};
  if (typeof req.body.html === 'string') {
    const html = cleanBuilderHtml(req.body.html);
    if (html.length > 3_000_000) throw new HttpError(400, 'This page is too large. Use pictures from the media library instead of pasted images.');
    changes.builder_html = html;
  } else if (req.body.html === null) changes.builder_html = null; // back to the ordinary text of the page
  if (['draft', 'published'].includes(req.body.status)) changes.status = req.body.status;
  if (!Object.keys(changes).length) throw new HttpError(400, 'Nothing to change');
  await update('pages', page.id, changes);
  await revise(req, page.id, 'update', { builder_html: page.builder_html, status: page.status });
  res.json({ ok: true });
});

export default router;

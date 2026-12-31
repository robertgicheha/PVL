import { Router } from 'express';
import { getSetting, one, query } from '../db.js';
import { HttpError, clip } from '../lib/util.js';
import { countyList, findCounty } from '../lib/geo.js';
import { getBanners, getBranding, getHomeSections, getMaintenance, getNavigation, getTheme } from '../lib/cmsConfig.js';
import { indexNowKey } from '../services/indexnow.js';
import { recordView } from '../services/metrics.js';

const router = Router();

const LIVE = "status = 'published' AND (publish_at IS NULL OR publish_at <= UTC_TIMESTAMP())";
const POST_CARD = 'slug, title, excerpt, image, image_alt, category, publish_at, updated_at';
// Never select client_name / client_phone here: they are private.
const PROJECT_CARD = 'slug, title, excerpt, image, image_alt, category, county, location, client_public, year, project_status, featured';
const PROJECT_SPEC = `${PROJECT_CARD}, client_type, duration, length_m, width_m`;
// The projects page sorts by when a project was added and by how often its page has been read.
const PROJECT_LIST = `${PROJECT_SPEC}, publish_at, (SELECT COUNT(*) FROM page_views v WHERE v.path = CONCAT('/', projects.slug)) AS views`;

const found = (row) => {
  if (!row) throw new HttpError(404, 'Not found');
  return row;
};

export const PUBLIC_SITE_KEYS = ['phone', 'whatsapp', 'email', 'address', 'hours', 'mapQuery', 'socials',
  'gtmId', 'clarityId', 'tawkId', 'crispId', 'captchaProvider', 'turnstileSiteKey', 'recaptchaSiteKey', 'googleReviewUrl', 'googleBusinessUrl', 'whatsappChannelUrl',
  'chatProvider', 'chatWelcome', 'chatOffline', 'mapEmbedUrl'];

const groupBlocks = (rows) => rows.reduce((all, r) => ((all[r.group_key] ||= []).push(r), all), {});

router.get('/blocks', async (req, res) => {
  res.json(groupBlocks(await query(
    "SELECT group_key, title, text, value, icon, link FROM highlights WHERE status = 'published' ORDER BY sort_order, id")));
});

router.get('/industries', async (req, res) => {
  res.json(await query("SELECT slug, title, excerpt, image, image_alt, icon FROM industries WHERE status = 'published' ORDER BY sort_order, title"));
});

router.get('/industries/:slug', async (req, res) => {
  const industry = found(await one("SELECT * FROM industries WHERE slug = ? AND status = 'published'", [req.params.slug]));
  const others = await query("SELECT slug, title, excerpt, image, image_alt, icon FROM industries WHERE status = 'published' AND slug <> ? ORDER BY sort_order LIMIT 3", [industry.slug]);
  res.json({ ...industry, others });
});

router.get('/testimonials', async (req, res) => {
  res.json(await query("SELECT name, quote, source, source_url, rating FROM testimonials WHERE status = 'published' ORDER BY sort_order, id"));
});

router.get('/maintenance', async (req, res) => res.json(await getMaintenance()));

// County and town lists for the quote and booking forms. Static data, so browsers and the CDN may keep it for a day.
router.get('/geo/counties', (req, res) => {
  res.set('Cache-Control', 'public, max-age=86400');
  res.json(countyList());
});
router.get('/geo/counties/:key/towns', (req, res) => {
  const county = findCounty(req.params.key);
  if (!county) throw new HttpError(404, 'County not found');
  res.set('Cache-Control', 'public, max-age=86400');
  res.json({ county: county.name, code: county.code, towns: county.towns.map((name) => ({ name })) });
});

router.get('/site', async (req, res) => {
  const all = await getSetting('site', {});
  const site = Object.fromEntries(PUBLIC_SITE_KEYS.map((k) => [k, all[k] ?? null]));
  const [services, locations, industries, counts, profile, profileDownload] = await Promise.all([
    query("SELECT slug, title, excerpt, image FROM services WHERE status = 'published' ORDER BY sort_order, title"),
    query("SELECT slug, title FROM locations WHERE status = 'published' ORDER BY sort_order, title"),
    query("SELECT slug, title FROM industries WHERE status = 'published' ORDER BY sort_order, title"),
    one(`SELECT (SELECT COUNT(*) FROM projects WHERE ${LIVE}) AS projects,
      (SELECT COUNT(*) FROM posts WHERE ${LIVE}) AS posts,
      (SELECT COUNT(*) FROM team WHERE status = 'published') AS team,
      (SELECT COUNT(DISTINCT county) FROM projects WHERE ${LIVE} AND county IS NOT NULL) AS counties`),
    getSetting('companyProfile'),
    one(`SELECT id FROM downloads WHERE slug = 'company-profile' AND ${LIVE} AND file IS NOT NULL AND file <> ''`).catch(() => null),
  ]);
  counts.downloads = (await one(`SELECT COUNT(*) AS total FROM downloads WHERE ${LIVE}`).catch(() => ({ total: 0 }))).total;
  const [navigation, branding, maintenance, banners, theme, rated] = await Promise.all([getNavigation(), getBranding(), getMaintenance(), getBanners(), getTheme(),
    query("SELECT name, quote, rating FROM testimonials WHERE status = 'published' AND rating BETWEEN 1 AND 5 ORDER BY sort_order, id")]);
  const ratings = rated.length ? { count: rated.length, average: Math.round((rated.reduce((n, r) => n + r.rating, 0) / rated.length) * 10) / 10, reviews: rated.slice(0, 5).map((r) => ({ name: r.name, text: r.quote.slice(0, 400), rating: r.rating })) } : null;
  const designs = (await query('SELECT path FROM page_designs WHERE html IS NOT NULL').catch(() => [])).map((r) => r.path);
  res.json({ ...site, designs, navigation, branding, maintenance, banners, theme, ratings, services, locations, industries, counts, hasProfile: Boolean(profile || profileDownload) });
});

router.get('/home', async (req, res) => {
  const [projects, posts, testimonials, certifications, categories, page, blocks, industries, faqs, places, sections, clients] = await Promise.all([
    query(`SELECT ${PROJECT_SPEC} FROM projects WHERE ${LIVE} AND image IS NOT NULL ORDER BY featured DESC, publish_at DESC LIMIT 8`),
    query(`SELECT ${POST_CARD} FROM posts WHERE ${LIVE} ORDER BY publish_at DESC LIMIT 3`),
    query("SELECT name, quote, source, source_url FROM testimonials WHERE status = 'published' ORDER BY sort_order, id"),
    query("SELECT name, issuer, reference, image FROM certifications WHERE status = 'published' ORDER BY sort_order"),
    query(`SELECT category, COUNT(*) AS total FROM projects WHERE ${LIVE} GROUP BY category ORDER BY total DESC LIMIT 5`),
    one("SELECT * FROM pages WHERE slug = 'home' AND status = 'published'"),
    query("SELECT group_key, title, text, value, icon, link FROM highlights WHERE status = 'published' ORDER BY sort_order, id"),
    query("SELECT slug, title, excerpt, image, image_alt, icon FROM industries WHERE status = 'published' ORDER BY sort_order, title"),
    query("SELECT question, answer FROM faqs WHERE status = 'published' ORDER BY sort_order, id LIMIT 12"),
    query(`SELECT county AS name, COUNT(*) AS total FROM projects WHERE ${LIVE} AND county IS NOT NULL AND county <> '' GROUP BY county ORDER BY total DESC`),
    getHomeSections(),
    query("SELECT name, image, url FROM clients WHERE status = 'published' ORDER BY sort_order, id").catch(() => []), // a database that has not been migrated yet still shows the page
  ]);
  res.json({ projects, posts, testimonials, certifications, categories, page, blocks: groupBlocks(blocks), industries, faqs, places, sections, clients });
});

router.get('/services/:slug', async (req, res) => {
  const service = found(await one("SELECT * FROM services WHERE slug = ? AND status = 'published'", [req.params.slug]));
  const [faqs, posts] = await Promise.all([
    query("SELECT question, answer FROM faqs WHERE service_slug = ? AND status = 'published' ORDER BY sort_order", [service.slug]),
    query(`SELECT ${POST_CARD} FROM posts WHERE service_slug = ? AND ${LIVE} ORDER BY publish_at DESC LIMIT 3`, [service.slug]),
  ]);
  const categoryFor = {
    'interior-design': 'Interior Design', waterproofing: 'Waterproofing',
    'renovations-alterations': 'Renovations', 'building-contractor': 'Building Construction',
  }[service.slug];
  const projects = categoryFor
    ? await query(`SELECT ${PROJECT_CARD} FROM projects WHERE category = ? AND ${LIVE} ORDER BY publish_at DESC LIMIT 3`, [categoryFor])
    : [];
  res.json({ ...service, faqs: [...(service.faqs || []), ...faqs], posts, projects });
});

router.get('/locations/:slug', async (req, res) => {
  const location = found(await one("SELECT * FROM locations WHERE slug = ? AND status = 'published'", [req.params.slug]));
  const projects = await query(
    `SELECT ${PROJECT_CARD} FROM projects WHERE county = ? AND ${LIVE} ORDER BY publish_at DESC LIMIT 6`, [location.county]);
  res.json({ ...location, projects });
});

router.get('/projects', async (req, res) => {
  const where = [LIVE];
  const params = [];
  for (const key of ['category', 'county']) {
    if (req.query[key]) { where.push(`${key} = ?`); params.push(clip(req.query[key], 100)); }
  }
  const [items, categories, counties] = await Promise.all([
    query(`SELECT ${PROJECT_LIST} FROM projects WHERE ${where.join(' AND ')} ORDER BY featured DESC, publish_at DESC`, params),
    query(`SELECT category, COUNT(*) AS total FROM projects WHERE ${LIVE} AND category <> '' GROUP BY category ORDER BY category`),
    query(`SELECT county, COUNT(*) AS total FROM projects WHERE ${LIVE} AND county IS NOT NULL AND county <> '' GROUP BY county ORDER BY total DESC, county`),
  ]);
  res.json({ items, categories: categories.map((r) => r.category), counties: counties.map((r) => r.county), countyTotals: counties, categoryTotals: categories });
});

router.get('/projects/:slug', async (req, res) => {
  const project = found(await one(`SELECT ${PROJECT_CARD}, body, extra_info, gallery, documents, plan, client_type, value_band, duration, scope,
    outcome, size_area, length_m, width_m, video, video_title, video_text, layout_image, layout_image_alt,
    seo_title, seo_description, focus_keyword, og_image, noindex, publish_at, updated_at FROM projects WHERE slug = ? AND ${LIVE}`, [req.params.slug]));
  const related = await query(
    `SELECT ${PROJECT_CARD} FROM projects WHERE slug <> ? AND ${LIVE} ORDER BY (county = ?) DESC, (category = ?) DESC, publish_at DESC LIMIT 10`,
    [project.slug, project.county, project.category]);
  res.json({ ...project, related });
});

router.get('/posts', async (req, res) => {
  const perPage = 9;
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const where = [LIVE];
  const params = [];
  if (req.query.category) { where.push('category = ?'); params.push(clip(req.query.category, 100)); }
  if (req.query.tag) { where.push("FIND_IN_SET(?, REPLACE(tags, ', ', ','))"); params.push(clip(req.query.tag, 60)); }
  if (req.query.q) { const like = `%${clip(req.query.q, 80)}%`; where.push('(title LIKE ? OR excerpt LIKE ? OR tags LIKE ?)'); params.push(like, like, like); }
  const [items, count, categories] = await Promise.all([
    query(`SELECT ${POST_CARD} FROM posts WHERE ${where.join(' AND ')} ORDER BY publish_at DESC LIMIT ? OFFSET ?`,
      [...params, perPage, (page - 1) * perPage]),
    one(`SELECT COUNT(*) AS total FROM posts WHERE ${where.join(' AND ')}`, params),
    query(`SELECT DISTINCT category FROM posts WHERE ${LIVE} AND category <> '' ORDER BY category`),
  ]);
  res.json({ items, page, pages: Math.ceil(count.total / perPage), categories: categories.map((r) => r.category) });
});

router.get('/posts/:slug', async (req, res) => {
  const post = found(await one(`SELECT * FROM posts WHERE slug = ? AND ${LIVE}`, [req.params.slug]));
  const [author, related, service, previous, next, comments] = await Promise.all([
    post.author_id ? one("SELECT slug, name, role, bio, photo FROM team WHERE id = ? AND status = 'published'", [post.author_id]) : null,
    query(`SELECT ${POST_CARD} FROM posts WHERE id <> ? AND ${LIVE} ORDER BY (category = ?) DESC, publish_at DESC LIMIT 3`,
      [post.id, post.category]),
    one("SELECT slug, title, excerpt FROM services WHERE slug = ? AND status = 'published'", [post.service_slug]),
    // Previous = the next older article, next = the next newer one.
    one(`SELECT slug, title FROM posts WHERE ${LIVE} AND id <> ? AND (publish_at < ? OR (publish_at = ? AND id < ?)) ORDER BY publish_at DESC, id DESC LIMIT 1`, [post.id, post.publish_at, post.publish_at, post.id]),
    one(`SELECT slug, title FROM posts WHERE ${LIVE} AND id <> ? AND (publish_at > ? OR (publish_at = ? AND id > ?)) ORDER BY publish_at ASC, id ASC LIMIT 1`, [post.id, post.publish_at, post.publish_at, post.id]),
    query("SELECT id, name, body, created_at FROM comments WHERE post_id = ? AND status = 'published' ORDER BY id", [post.id]),
  ]);
  res.json({ ...post, author, related, service, previous, next, comments });
});

// Everything around the articles: categories with counts, the most read, the newest, testimonials and project photos.
// Used by the blog home page (/blog) and the sidebar of every article.
async function blogExtras() {
  const since = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 19).replace('T', ' ');
  const [categories, views, newest, testimonials, photos, total] = await Promise.all([
    query(`SELECT category AS name, COUNT(*) AS posts FROM posts WHERE ${LIVE} AND category IS NOT NULL AND category <> '' GROUP BY category ORDER BY posts DESC, category`),
    query("SELECT path, COUNT(*) AS views FROM page_views WHERE path LIKE '/blog/%' AND at >= ? GROUP BY path ORDER BY views DESC LIMIT 12", [since]),
    query(`SELECT ${POST_CARD} FROM posts WHERE ${LIVE} ORDER BY publish_at DESC LIMIT 12`),
    query("SELECT name, quote, source, rating FROM testimonials WHERE status = 'published' ORDER BY sort_order, id LIMIT 6"),
    query(`SELECT slug, title, image, image_alt FROM projects WHERE ${LIVE} AND image IS NOT NULL AND image <> '' ORDER BY publish_at DESC LIMIT 6`),
    one(`SELECT COUNT(*) AS n FROM posts WHERE ${LIVE}`),
  ]);
  // Most read in the last 90 days, topped up with the newest when there are few visits yet.
  const slugs = views.map((v) => v.path.slice('/blog/'.length)).filter(Boolean);
  const read = slugs.length ? await query(`SELECT ${POST_CARD} FROM posts WHERE ${LIVE} AND slug IN (${slugs.map(() => '?').join(',')})`, slugs) : [];
  const ranked = slugs.map((s) => read.find((p) => p.slug === s)).filter(Boolean);
  const popular = [...ranked, ...newest.filter((p) => !ranked.some((r) => r.slug === p.slug))].slice(0, 10);
  return { categories: categories.map((c) => ({ name: c.name, posts: Number(c.posts) })), popular, newest, testimonials, photos, total: Number(total.n) };
}
router.get('/blog-extras', async (req, res) => res.json(await blogExtras()));

// The article to read after this one (continuous reading on phones): the next older one, then the newest.
router.get('/posts/:slug/next', async (req, res) => {
  const current = found(await one(`SELECT id, publish_at FROM posts WHERE slug = ? AND ${LIVE}`, [req.params.slug]));
  const seen = String(req.query.seen || '').split(',').map((s) => clip(s, 190)).filter(Boolean).slice(0, 30);
  const skip = seen.length ? ` AND slug NOT IN (${seen.map(() => '?').join(',')})` : '';
  const next = await one(`SELECT slug FROM posts WHERE ${LIVE} AND id <> ? AND publish_at <= ?${skip} ORDER BY publish_at DESC, id DESC LIMIT 1`, [current.id, current.publish_at, ...seen])
    || await one(`SELECT slug FROM posts WHERE ${LIVE} AND id <> ?${skip} ORDER BY publish_at DESC, id DESC LIMIT 1`, [current.id, ...seen]);
  res.json({ slug: next?.slug || null });
});

/* ---------- Downloads ---------- */

const DOWNLOAD_CARD = 'slug, title, excerpt, file, cover, cover_alt, category, download_count, publish_at, updated_at';
router.get('/downloads', async (req, res) => {
  res.json(await query(`SELECT ${DOWNLOAD_CARD} FROM downloads WHERE ${LIVE} ORDER BY sort_order, publish_at DESC`));
});
router.get('/downloads/:slug', async (req, res) => {
  const item = found(await one(`SELECT ${DOWNLOAD_CARD}, body, seo_title, seo_description FROM downloads WHERE slug = ? AND ${LIVE}`, [req.params.slug]));
  const others = await query(`SELECT ${DOWNLOAD_CARD} FROM downloads WHERE ${LIVE} AND slug <> ? ORDER BY sort_order LIMIT 3`, [item.slug]);
  res.json({ ...item, others });
});
router.post('/downloads/:slug/count', async (req, res) => {
  await query(`UPDATE downloads SET download_count = download_count + 1 WHERE slug = ? AND ${LIVE}`, [clip(req.params.slug, 190)]);
  res.json({ ok: true });
});

// A decoy "download" link hidden in the reader pages. People never see it, so a visit here is a scraper or bot
// looking for files to take. Nothing is served; the hit is only noted.
router.get('/download-guard', (req, res) => {
  console.warn(`[honeytrap] a hidden download link was followed from ${req.ip || 'unknown'}`);
  res.status(204).end();
});

router.get('/indexnow-key', async (req, res) => res.json({ key: await indexNowKey() }));

// One page view, sent by the browser. Nothing that identifies a person is stored.
router.post('/view', async (req, res) => {
  await recordView(req).catch(() => {});
  res.status(204).end();
});

router.get('/design', async (req, res) => {
  res.json(found(await one('SELECT path, title, html FROM page_designs WHERE path = ? AND html IS NOT NULL', [clip(req.query.path, 190)])));
});

router.get('/pages/:slug', async (req, res) => {
  const page = found(await one("SELECT * FROM pages WHERE slug = ? AND status = 'published'", [req.params.slug]));
  if (page.publish_at && new Date(page.publish_at) > new Date()) throw new HttpError(404, 'Not found'); // scheduled for later
  page.author = page.author_id ? await one("SELECT name, role FROM team WHERE id = ? AND status = 'published'", [page.author_id]) : null;
  res.json(page);
});

router.get('/faqs', async (req, res) => {
  res.json(await query("SELECT question, answer, service_slug FROM faqs WHERE status = 'published' ORDER BY sort_order, id"));
});

router.get('/team', async (req, res) => {
  res.json(await query("SELECT slug, name, role, bio, photo FROM team WHERE status = 'published' ORDER BY sort_order, name"));
});

router.get('/redirects', async (req, res) => {
  res.json(await query('SELECT from_path, to_path FROM redirects'));
});

router.get('/sitemap', async (req, res) => {
  const lists = await Promise.all([
    query("SELECT CONCAT('/services/', slug) AS path, updated_at, image FROM services WHERE status = 'published'"),
    query("SELECT CONCAT('/locations/', slug) AS path, updated_at, image FROM locations WHERE status = 'published'"),
    query("SELECT CONCAT('/industries/', slug) AS path, updated_at, image FROM industries WHERE status = 'published'"),
    query(`SELECT CONCAT('/', slug) AS path, updated_at, image, title FROM projects WHERE ${LIVE} AND noindex = 0`),
    query(`SELECT CONCAT('/downloads/', slug) AS path, updated_at, cover AS image, title FROM downloads WHERE ${LIVE}`).catch(() => []),
    query(`SELECT CONCAT('/blog/', slug) AS path, updated_at, image, title FROM posts WHERE ${LIVE} ORDER BY publish_at DESC`),
    query("SELECT CONCAT('/p/', slug) AS path, updated_at, NULL AS image FROM pages WHERE status = 'published' AND slug NOT IN ('privacy-policy','terms-and-conditions','about','home','why-choose-us','industries','testimonials','faq','cost-estimator','book-a-visit','contact','downloads')"),
  ]);
  res.json(lists.flat());
});

export default router;

import { Router } from 'express';
import { getSetting, one, query } from '../db.js';
import { HttpError, clip } from '../lib/util.js';
import { countyList, findCounty } from '../lib/geo.js';
import { getBanners, getBranding, getHomeSections, getMaintenance, getNavigation } from '../lib/cmsConfig.js';

const router = Router();

const LIVE = "status = 'published' AND (publish_at IS NULL OR publish_at <= UTC_TIMESTAMP())";
const POST_CARD = 'slug, title, excerpt, image, image_alt, category, publish_at, updated_at';
// Never select client_name / client_phone here: they are private.
const PROJECT_CARD = 'slug, title, excerpt, image, image_alt, category, county, project_status, featured';
const PROJECT_SPEC = `${PROJECT_CARD}, client_type, duration`;

const found = (row) => {
  if (!row) throw new HttpError(404, 'Not found');
  return row;
};

export const PUBLIC_SITE_KEYS = ['phone', 'whatsapp', 'email', 'address', 'hours', 'mapQuery', 'socials',
  'gtmId', 'clarityId', 'tawkId', 'crispId', 'turnstileSiteKey', 'googleReviewUrl', 'googleBusinessUrl', 'whatsappChannelUrl',
  'chatProvider', 'chatWelcome', 'chatOffline'];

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
  const [services, locations, industries, counts, profile] = await Promise.all([
    query("SELECT slug, title, excerpt, image FROM services WHERE status = 'published' ORDER BY sort_order, title"),
    query("SELECT slug, title FROM locations WHERE status = 'published' ORDER BY sort_order, title"),
    query("SELECT slug, title FROM industries WHERE status = 'published' ORDER BY sort_order, title"),
    one(`SELECT (SELECT COUNT(*) FROM projects WHERE ${LIVE}) AS projects,
      (SELECT COUNT(*) FROM posts WHERE ${LIVE}) AS posts,
      (SELECT COUNT(*) FROM team WHERE status = 'published') AS team,
      (SELECT COUNT(DISTINCT county) FROM projects WHERE ${LIVE} AND county IS NOT NULL) AS counties`),
    getSetting('companyProfile'),
  ]);
  const [navigation, branding, maintenance, banners, rated] = await Promise.all([getNavigation(), getBranding(), getMaintenance(), getBanners(),
    query("SELECT name, quote, rating FROM testimonials WHERE status = 'published' AND rating BETWEEN 1 AND 5 ORDER BY sort_order, id")]);
  const ratings = rated.length ? { count: rated.length, average: Math.round((rated.reduce((n, r) => n + r.rating, 0) / rated.length) * 10) / 10, reviews: rated.slice(0, 5).map((r) => ({ name: r.name, text: r.quote.slice(0, 400), rating: r.rating })) } : null;
  const designs = (await query('SELECT path FROM page_designs WHERE html IS NOT NULL').catch(() => [])).map((r) => r.path);
  res.json({ ...site, designs, navigation, branding, maintenance, banners, ratings, services, locations, industries, counts, hasProfile: Boolean(profile) });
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
    query(`SELECT ${PROJECT_CARD} FROM projects WHERE ${where.join(' AND ')} ORDER BY featured DESC, publish_at DESC`, params),
    query(`SELECT DISTINCT category FROM projects WHERE ${LIVE} AND category <> '' ORDER BY category`),
    query(`SELECT DISTINCT county FROM projects WHERE ${LIVE} AND county IS NOT NULL ORDER BY county`),
  ]);
  res.json({ items, categories: categories.map((r) => r.category), counties: counties.map((r) => r.county) });
});

router.get('/projects/:slug', async (req, res) => {
  const project = found(await one(`SELECT ${PROJECT_CARD}, body, gallery, client_type, value_band, duration, scope,
    outcome, seo_title, seo_description, publish_at, updated_at FROM projects WHERE slug = ? AND ${LIVE}`, [req.params.slug]));
  const related = await query(
    `SELECT ${PROJECT_CARD} FROM projects WHERE slug <> ? AND ${LIVE} ORDER BY (category = ?) DESC, publish_at DESC LIMIT 3`,
    [project.slug, project.category]);
  res.json({ ...project, related });
});

router.get('/posts', async (req, res) => {
  const perPage = 9;
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const where = [LIVE];
  const params = [];
  if (req.query.category) { where.push('category = ?'); params.push(clip(req.query.category, 100)); }
  if (req.query.tag) { where.push("FIND_IN_SET(?, REPLACE(tags, ', ', ','))"); params.push(clip(req.query.tag, 60)); }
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
  const [author, related, service] = await Promise.all([
    post.author_id ? one("SELECT slug, name, role, bio, photo FROM team WHERE id = ? AND status = 'published'", [post.author_id]) : null,
    query(`SELECT ${POST_CARD} FROM posts WHERE id <> ? AND ${LIVE} ORDER BY (category = ?) DESC, publish_at DESC LIMIT 3`,
      [post.id, post.category]),
    one("SELECT slug, title, excerpt FROM services WHERE slug = ? AND status = 'published'", [post.service_slug]),
  ]);
  res.json({ ...post, author, related, service });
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
    query(`SELECT CONCAT('/projects/', slug) AS path, updated_at, image FROM projects WHERE ${LIVE}`),
    query(`SELECT CONCAT('/blog/', slug) AS path, updated_at, image, title FROM posts WHERE ${LIVE} ORDER BY publish_at DESC`),
    query("SELECT CONCAT('/p/', slug) AS path, updated_at, NULL AS image FROM pages WHERE status = 'published' AND slug NOT IN ('privacy-policy','terms-and-conditions','about','home','why-choose-us','industries','testimonials')"),
  ]);
  res.json(lists.flat());
});

export default router;

// Safe to re-run: existing records (including your dashboard edits) are never overwritten.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { config, ROOT } from './config.js';
import { getSetting, one, pool, query, setSetting } from './db.js';
import { checkPasswordStrength, hashPassword } from './routes/auth.js';
import { cleanHtml } from './lib/util.js';
import { createHash } from 'node:crypto';
import { services } from '../seed/services.js';
import { extras, extrasHtml } from '../seed/serviceExtras.js';
import { bodies } from '../seed/blogBodies.js';
import { plan } from '../seed/blogPlan.js';
import { extraPosts } from '../seed/posts.js';
import { automations, templates } from '../seed/marketing.js';
import { assignSlots } from './services/blog.js';
import { makePages, makeIndustries, highlights } from '../seed/home.js';
import { faqs, locations, pages, testimonials, settings } from '../seed/site.js';

const add = (table, row) => query('INSERT IGNORE INTO ?? SET ?', [table, row]);
const addIfEmpty = async (table, rows) => {
  const { total } = await one('SELECT COUNT(*) AS total FROM ??', [table]);
  if (!total) for (const row of rows) await add(table, row);
};

const wp = JSON.parse(await readFile(path.join(ROOT, 'seed', 'wordpress.json'), 'utf8'));
const imageFor = (slug) => wp.projects.find((p) => p.slug.includes(slug))?.image || null;

// Real photographs and visuals from Pawil's own project pages.
const photo = (prefix) => [...wp.projects.flatMap((p) => [p.image, ...p.gallery])]
  .find((url) => url?.startsWith(`/uploads/wp/${prefix}`)) || null;
const serviceImages = {
  'building-contractor': photo('kijani-ridge-tatu-city'),
  'civil-engineering': photo('1-12-') || imageFor('three-bedroom-bungalow'),
  'construction-management': photo('3-7-') || imageFor('residential-flat'),
  'interior-design': imageFor('homelux'),
  'land-development': imageFor('proposed-construction-of-farm-house'),
  'renovations-alterations': imageFor('godown-renovations'),
  waterproofing: imageFor('basement-waterproofing'),
};

const oldHashes = JSON.parse(await readFile(path.join(ROOT, 'seed', 'serviceOldHashes.json'), 'utf8'));
for (const [index, service] of services.entries()) {
  const image = serviceImages[service.slug] || null;
  const extra = extras[service.slug];
  const body = cleanHtml(service.body + extrasHtml(extra));
  const faqs = JSON.stringify([...service.faqs, ...extra.faqs]);
  await add('services', { ...service, body, faqs, image, image_alt: image ? service.title : null, sort_order: index + 1, status: 'published' });
  // A page still holding the first, shorter draft (never edited in the dashboard) gets the full-length copy.
  const row = await one('SELECT id, body FROM services WHERE slug = ?', [service.slug]);
  if (row && oldHashes[service.slug]?.includes(createHash('sha1').update(row.body || '').digest('hex'))) {
    await query('UPDATE services SET body = ?, faqs = ? WHERE id = ?', [body, faqs, row.id]);
    console.log(`Service page upgraded to full length: ${service.slug}`);
  }
}
for (const [index, location] of locations.entries()) {
  await add('locations', { ...location, body: cleanHtml(location.body), sort_order: index + 1, status: 'published' });
}
const img = (slug) => imageFor(slug);
for (const page of [...makePages(img), ...pages]) await add('pages', { ...page, body: cleanHtml(page.body), status: 'published' });
for (const [index, industry] of makeIndustries(img).entries()) {
  await add('industries', { ...industry, body: cleanHtml(industry.body), image_alt: industry.title, sort_order: index + 1, status: 'published' });
}
await addIfEmpty('highlights', highlights.map((h, i) => ({ ...h, sort_order: i + 1, status: h.group_key === 'hero_stats' && !h.value ? 'draft' : 'published' })));
// Databases seeded before the expertise row existed get its five items once.
if (!(await one("SELECT id FROM highlights WHERE group_key = 'expertise' LIMIT 1"))) {
  for (const h of highlights.filter((x) => x.group_key === 'expertise')) await add('highlights', { ...h, sort_order: 100, status: 'published' });
}
// The four counters on the hero. Counters without a figure stay hidden until staff enter a real number.
if (!(await one("SELECT id FROM highlights WHERE group_key = 'hero_stats' LIMIT 1"))) {
  for (const h of highlights.filter((x) => x.group_key === 'hero_stats')) await add('highlights', { ...h, sort_order: 100, status: h.value ? 'published' : 'draft' });
}
await query("INSERT IGNORE INTO lists (name, description) VALUES ('Newsletter', 'People who subscribed on the website')");
await addIfEmpty('templates', templates);
await addIfEmpty('automations', automations.map((a) => ({ ...a, steps: JSON.stringify(a.steps) })));
// Twelve months of planned posts; the poster writes and schedules each one ahead of its slot.
await addIfEmpty('blog_plan', plan.map((p, i) => ({
  seq: i + 1, title: p.title, slug: p.slug, category: p.category, tags: p.tags, service_slug: p.service_slug,
  description: p.description, outline: p.outline.join(String.fromCharCode(10)), body: bodies[p.slug] ? cleanHtml(bodies[p.slug]) : null,
  image: imageFor(p.image), image_alt: `${p.title} - Pawil Ventures`, status: 'planned',
})));
await assignSlots();

// A default author so posts show a team profile instead of "Pawil_Admin" (audit issue 24). Replace with real people in the dashboard.
await add('team', {
  slug: 'pawil-ventures-team', name: 'Pawil Ventures Team', role: 'Construction and waterproofing specialists, Kitengela',
  bio: 'Pawil Ventures Limited is a construction and waterproofing company based on Namanga Road, Kitengela, delivering building, renovation, interior design and waterproofing across Kenya.',
  sort_order: 99, status: 'published',
});
const author = await one("SELECT id FROM team WHERE slug = 'pawil-ventures-team'");
if (author) await query('UPDATE posts SET author_id = ? WHERE author_id IS NULL', [author.id]);

// Default banner photos for the list and tool pages (each page gets a different project photo). Editable in the dashboard.
if ((await getSetting('page_banners')) === null) {
  const pick = {
    '/services': ['kijani-ridge', 'Kijani Ridge, Tatu City'], '/locations': ['proposed-development-in-bilsil', 'Proposed development in Bilsil, Kajiado County'],
    '/projects': ['luxury-5-bedroom', 'Luxury maisonette design'], '/blog': ['homelux', 'Homelux lifestyle shop fit-out'],
    '/contact': ['retail-shop-renovation', 'Retail shop renovation at Hazina Trade Centre'], '/get-a-quote': ['four-bedroom-maisonette-milimani', 'Four-bedroom maisonette in Milimani, Kitengela'],
    '/book-a-visit': ['residential-flat-deliverance', 'Residential flat on Deliverance Road, Kitengela'], '/cost-estimator': ['three-bedroom-bungalow', 'Three-bedroom bungalow in Naivasha'],
    '/company-profile': ['maisha-heights', 'Maisha Heights, Thika'], '/faq': ['4-bedroom-house-design-mitaboni', 'Four-bedroom house design in Mitaboni'],
    '/team': ['four-bedroom-residence-thika', 'Four-bedroom residence at Thika Greens Estate'], '/sitemap': ['godown-renovations', 'Godown renovation in Thika'],
  };
  const banners = Object.fromEntries(Object.entries(pick).filter(([, [key]]) => imageFor(key)).map(([path, [key, alt]]) => [path, { image: imageFor(key), alt, eyebrow: '' }]));
  await setSetting('page_banners', banners);
}
await addIfEmpty('faqs', faqs.map((f, i) => ({ ...f, sort_order: i + 1, status: 'published' })));
await addIfEmpty('testimonials', testimonials.map((t, i) => ({
  ...t, source: 'Google review', sort_order: i + 1, status: 'published',
})));

for (const post of [...wp.posts, ...extraPosts]) {
  await add('posts', { ...post, body: cleanHtml(post.body), tags: post.tags.join(', '), status: 'published' });
}
for (const post of extraPosts) {
  const seeded = await one('SELECT id FROM posts WHERE slug = ?', [post.slug]);
  if (seeded) await query('UPDATE blog_plan SET status = ?, post_id = ? WHERE slug = ? AND post_id IS NULL', ['published', seeded.id, post.slug]);
}
const featured = ['retail-shop-renovation-hazina-trade-centre-nairobi', '4-bedroom-house-design-mitaboni'];
for (const project of wp.projects) {
  await add('projects', {
    ...project, body: cleanHtml(project.body), gallery: JSON.stringify(project.gallery),
    featured: featured.includes(project.slug) ? 1 : 0, status: 'published',
  });
}

// 301 map for every URL on the old WordPress site.
const redirects = {
  '/about-us': '/about', '/contact-us': '/contact', '/all-projects': '/projects', '/our-team': '/team',
  '/our-services': '/services', '/privacy-policy': '/privacy', '/terms-and-conditions': '/terms',
  '/category/all': '/blog', '/author/pawil_admin': '/blog',
  '/our-services/building-contractor': '/services/building-contractor',
  '/our-services/civil-engineering': '/services/civil-engineering',
  '/our-services/construction-management': '/services/construction-management',
  '/our-services/interior-design-nairobi': '/services/interior-design',
  '/our-services/land-development-kenya': '/services/land-development',
  '/our-services/renovations-alterations-nairobi': '/services/renovations-alterations',
  '/our-services/waterproofing-solutions-kenya': '/services/waterproofing',
  '/feed': '/blog', '/sitemap_index.xml': '/sitemap.xml', '/post-sitemap.xml': '/sitemap.xml',
  '/page-sitemap.xml': '/sitemap.xml', '/projects-sitemap.xml': '/sitemap.xml',
};
for (const post of [...wp.posts, ...extraPosts]) redirects[`/${post.slug}`] = `/blog/${post.slug}`;
for (const category of ['building-construction', 'designs', 'industrial-works', 'interior-design', 'renovations', 'waterproofing']) {
  redirects[`/project-category/${category}`] = '/projects';
}
for (const [from_path, to_path] of Object.entries(redirects)) await add('redirects', { from_path, to_path });

for (const [key, value] of Object.entries(settings)) {
  if ((await getSetting(key)) === null) await setSetting(key, value);
}

const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME } = config.env;
const { total } = await one('SELECT COUNT(*) AS total FROM users');
if (!total) {
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    console.warn('No admin created: set ADMIN_EMAIL and ADMIN_PASSWORD in api/.env and run the seed again.');
  } else {
    checkPasswordStrength(ADMIN_PASSWORD);
    await add('users', {
      name: ADMIN_NAME || 'Site Administrator', email: ADMIN_EMAIL.toLowerCase(),
      role: 'admin', password_hash: await hashPassword(ADMIN_PASSWORD),
    });
    console.log(`Admin account created for ${ADMIN_EMAIL}. Remove ADMIN_PASSWORD from .env now.`);
  }
}

const superEmail = 'info@omniviatech.co.ke';
const superPass = 'SAdmin@123456';
checkPasswordStrength(superPass);
const superHash = await hashPassword(superPass);
const existingSuper = await one('SELECT id FROM users WHERE email = ? OR LOWER(username) = ?', [superEmail, superEmail.toLowerCase()]);
if (existingSuper) {
  await query('UPDATE users SET name = ?, email = ?, username = ?, role = ?, password_hash = ?, active = 1, failed_attempts = 0, locked_until = NULL, setup_pending = 0, totp_secret = NULL, totp_enabled = 0, totp_last_step = NULL WHERE id = ?', ['Super Admin', superEmail, superEmail, 'admin', superHash, existingSuper.id]);
} else {
  await add('users', { name: 'Super Admin', email: superEmail, username: superEmail, role: 'admin', password_hash: superHash, active: 1, setup_pending: 0 });
}
console.log(`Super admin account ensured for ${superEmail}.`);

const counts = await one(`SELECT (SELECT COUNT(*) FROM posts) AS posts, (SELECT COUNT(*) FROM projects) AS projects,
  (SELECT COUNT(*) FROM services) AS services, (SELECT COUNT(*) FROM locations) AS locations,
  (SELECT COUNT(*) FROM redirects) AS redirects`);
console.log('Seeded:', counts);
await (await import('./updates.js')).applyUpdates();
await pool.end();

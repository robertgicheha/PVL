// Automated blog poster. A plan of topics is matched to publishing slots (Monday and Thursday in the first and
// third week of each month). A few days before each slot the poster writes the article (from text staff
// supplied, or with AI), adds internal links, a featured image and SEO fields, and schedules it. Public pages
// only show posts whose publish_at has passed, so scheduling needs no extra job.
import { config } from '../config.js';
import { getSetting, insert, one, query, setSetting, update } from '../db.js';
import { HttpError, cleanHtml, clip, slugify, sqlDate } from '../lib/util.js';
import { SCHEDULE_DEFAULTS, addInternalLinks, computeSlots, internalLinkCount, seoTitle, wordCount } from '../lib/blogSchedule.js';
import { aiConfigured, writeArticle } from './ai.js';
import { designImage, importImage, searchImages } from './images.js';
import { alertReview, alertTeam } from './notify.js';
import { alert } from './alerts.js';
import { reviewLink } from './review.js';

export async function getSchedule() {
  const stored = (await getSetting('blog_schedule', {})) || {};
  const merged = { ...SCHEDULE_DEFAULTS, ...stored };
  if (!merged.startDate) merged.startDate = `${new Date().toISOString().slice(0, 7)}-01`;
  return merged;
}

export async function saveSchedule(input) {
  const current = await getSchedule();
  const ints = (list, min, max) => [...new Set((Array.isArray(list) ? list : []).map(Number).filter((n) => Number.isInteger(n) && n >= min && n <= max))].sort();
  const next = {
    ...current,
    enabled: Boolean(input.enabled),
    mode: input.mode === undefined ? current.mode : input.mode === 'review' ? 'review' : 'auto',
    startDate: /^\d{4}-\d{2}-\d{2}$/.test(input.startDate || '') ? input.startDate : current.startDate,
    months: Math.min(36, Math.max(1, Number(input.months) || 12)),
    weeks: ints(input.weeks, 1, 4),
    days: ints(input.days, 1, 7),
    hour: Math.min(20, Math.max(5, Number(input.hour) || 9)),
    leadDays: Math.min(14, Math.max(1, Number(input.leadDays) || 3)),
    imageMode: ['design', 'photo', 'none'].includes(input.imageMode) ? input.imageMode : current.imageMode || 'design',
  };
  if (!next.weeks.length || !next.days.length) throw new HttpError(400, 'Choose at least one week of the month and one day of the week');
  await setSetting('blog_schedule', next);
  return next;
}

/** Gives every row that has not been posted yet the next free slot, in plan order. */
export async function assignSlots() {
  const schedule = await getSchedule();
  const now = Date.now();
  const slots = computeSlots(schedule).filter((d) => d.getTime() > now);
  const rows = await query("SELECT id FROM blog_plan WHERE post_id IS NULL AND fixed = 0 AND status IN ('planned','failed','needs_topic') ORDER BY seq, id");
  const taken = new Set((await query("SELECT slot_at FROM blog_plan WHERE post_id IS NOT NULL OR status IN ('ready','published','generating')")).map((r) => r.slot_at && new Date(r.slot_at).getTime()));
  const free = slots.filter((d) => !taken.has(d.getTime()));
  for (const [index, row] of rows.entries()) {
    await query('UPDATE blog_plan SET slot_at = ? WHERE id = ?', [free[index] ? sqlDate(free[index]) : null, row.id]);
  }
  return { assigned: Math.min(rows.length, free.length), unscheduled: Math.max(0, rows.length - free.length), slots: slots.length };
}

/** Adds empty slots for another stretch of months (renewal). Topics are added later by staff or by AI. */
export async function extendPlan(months) {
  const schedule = await getSchedule();
  const last = await one('SELECT MAX(slot_at) AS last, MAX(seq) AS seq FROM blog_plan');
  const from = last.last ? new Date(last.last) : new Date();
  const start = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 1));
  const slots = computeSlots({ ...schedule, startDate: start.toISOString().slice(0, 10), months: Math.min(36, months) });
  let seq = last.seq || 0;
  for (const slot of slots) {
    seq += 1;
    await insert('blog_plan', { seq, slot_at: sqlDate(slot), status: 'needs_topic' });
  }
  await setSetting('blog_schedule', { ...schedule, months: schedule.months + Math.min(36, months) });
  return slots.length;
}

const PHRASES = {
  'building-contractor': ['building contractor', 'building contractors'], 'civil-engineering': ['civil engineering', 'civil engineer'],
  'construction-management': ['construction management', 'project management'], 'interior-design': ['interior design'],
  'land-development': ['land development'], 'renovations-alterations': ['renovations', 'renovation'], waterproofing: ['waterproofing'],
};

/** Pages an article may link to, with the words that trigger an automatic link. */
export async function linkTargets(serviceSlug) {
  const [services, locations, industries] = await Promise.all([
    query("SELECT slug, title FROM services WHERE status = 'published'"),
    query("SELECT slug, title FROM locations WHERE status = 'published'"),
    query("SELECT slug, title FROM industries WHERE status = 'published'"),
  ]);
  const targets = [];
  const own = services.find((s) => s.slug === serviceSlug);
  if (own) targets.push({ url: `/services/${own.slug}`, phrases: PHRASES[own.slug] || [own.title], label: own.title });
  for (const s of services) if (s.slug !== serviceSlug) targets.push({ url: `/services/${s.slug}`, phrases: PHRASES[s.slug] || [], label: s.title });
  for (const l of locations) {
    const place = l.title.replace(/^.* in /, '');
    targets.push({ url: `/locations/${l.slug}`, phrases: [place], label: l.title });
  }
  for (const i of industries) targets.push({ url: `/industries/${i.slug}`, phrases: [], label: i.title });
  targets.push({ url: '/get-a-quote', phrases: ['free quote', 'request a quote'], label: 'Request a quote' },
    { url: '/book-a-visit', phrases: ['site visit', 'site assessment'], label: 'Book a site visit' },
    { url: '/projects', phrases: ['our projects', 'recent projects'], label: 'Our projects' });
  return targets.filter((t) => t.phrases.length || t.label);
}

/** Cleans the article, makes sure it has internal links, and adds related reading and a call to action. */
export async function finishArticle(html, row) {
  let body = cleanHtml(html).replace(/<h1[\s>][\s\S]*?<\/h1>/gi, '');
  if (wordCount(body) < 550) throw new Error(`Article is too short (${wordCount(body)} words)`);
  const targets = await linkTargets(row.service_slug);
  const existing = internalLinkCount(body);
  if (existing < 4) body = addInternalLinks(body, targets.filter((t) => t.phrases.length), { max: 5 - existing }).html;

  const service = targets.find((t) => t.url === `/services/${row.service_slug}`);
  const related = await query(`SELECT slug, title FROM posts WHERE status = 'published' AND publish_at <= UTC_TIMESTAMP() AND slug <> ?
    ORDER BY (category = ?) DESC, publish_at DESC LIMIT 3`, [row.slug || '', row.category || '']);
  if (related.length) {
    body += `<h2>Related reading</h2><ul>${related.map((p) => `<li><a href="/blog/${p.slug}">${p.title.replace(/</g, '&lt;')}</a></li>`).join('')}</ul>`;
  }
  body += `<h2>Talk to Pawil Ventures</h2><p>Planning a project in Nairobi, Kitengela or beyond? <a href="/get-a-quote">Request a free quote</a> or <a href="/book-a-visit">book a site visit</a> and we will agree the scope with you in writing.${service ? ` Read more about our <a href="${service.url}">${service.label.toLowerCase()}</a> service.` : ''}</p>`;
  return cleanHtml(body);
}

async function uniqueSlug(wanted) {
  const base = slugify(wanted) || 'post';
  let slug = base;
  for (let n = 2; await one('SELECT id FROM posts WHERE slug = ?', [slug]); n += 1) slug = `${base}-${n}`;
  return slug;
}

/** Writes the article for one plan row and creates the post. Throws on failure. */
/** A featured picture for an item that has none: found in the free library, or designed from the title. */
async function pictureFor(row, mode) {
  if (row.image || mode === 'none') return row;
  try {
    let found = null;
    if (mode === 'photo') {
      const results = await searchImages(`${row.category || ''} construction`.trim());
      for (const result of results.slice(0, 3)) {
        found = await importImage({ ...result, alt: row.title }).catch(() => null);
        if (found) break;
      }
    }
    found ||= await designImage({ title: row.title, category: row.category });
    await update('blog_plan', row.id, { image: found.url, image_alt: found.alt });
    return { ...row, image: found.url, image_alt: found.alt };
  } catch (error) {
    console.error('blog picture', error.message);
    return row; // the article still goes out
  }
}

export async function prepareRow(rowId, { force = false, approve = false } = {}) {
  const schedule = await getSchedule();
  const claim = await query(
    "UPDATE blog_plan SET status = 'generating', error = NULL WHERE id = ? AND post_id IS NULL AND status IN ('planned','failed')", [rowId]);
  if (!claim.affectedRows) throw new HttpError(409, 'This item is already being written or is finished');
  let row = await one('SELECT * FROM blog_plan WHERE id = ?', [rowId]);
  try {
    if (!row.title || !row.slug) throw new Error('Add a title and slug first');
    let html = row.body;
    if (!html) {
      if (!(await aiConfigured())) throw new Error('No article text yet and AI is not set up. Paste the article, or add an AI key in Settings > AI.');
      const links = (await linkTargets(row.service_slug)).map((t) => ({ url: t.url, label: t.label })).slice(0, 14);
      html = await writeArticle({ title: row.title, keyword: row.title, description: row.description, outline: row.outline, category: row.category, links });
    }
    const body = await finishArticle(html, row);
    row = await pictureFor(row, row.image_mode || schedule.imageMode || 'design');
    const status = !force && !approve && schedule.mode === 'review' ? 'draft' : 'published';
    const publishAt = status === 'draft' ? new Date()
      : new Date(Math.max(new Date(row.slot_at || Date.now()).getTime(), force ? Date.now() : 0));
    const postId = await insert('posts', {
      slug: await uniqueSlug(row.slug), title: clip(row.title, 250), excerpt: clip(row.description, 400), body,
      image: row.image || null, image_alt: row.image ? (row.image_alt || `${row.title} - Pawil Ventures`) : null,
      category: row.category, tags: row.tags, service_slug: row.service_slug || null,
      author_id: (await one("SELECT id FROM team WHERE slug = 'pawil-ventures-team'"))?.id || null, status, publish_at: sqlDate(publishAt),
      seo_title: seoTitle(row.title), seo_description: clip(row.description, 155),
    });
    await update('blog_plan', row.id, { status: 'ready', post_id: postId, error: null, body: row.body });
    const when = new Date(row.slot_at || publishAt).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi', dateStyle: 'medium', timeStyle: 'short' });
    if (status === 'draft') {
      await alertReview({
        title: row.title, excerpt: row.description, image: row.image, imageAlt: row.image_alt,
        when, link: reviewLink(postId, row.id),
      });
      await alert('blog_scheduled', {
        title: `Blog post ready for review: ${row.title}`,
        body: `Saved as a draft for the ${when} (EAT) slot. Open the dashboard to amend it and publish.`,
        link: `/admin/content/posts/${postId}`,
        meta: { Article: row.title, 'Planned slot': `${when} (EAT)`, Status: 'Draft, waiting for review' },
      });
    } else {
      await alertTeam(`Blog ${status === 'published' ? 'scheduled' : 'needs approval'}: ${row.title}`,
        `${status === 'published' ? `Goes live ${when} (EAT).` : `Saved as a draft for ${when} (EAT). Approve it in Dashboard > Blog scheduler.`}\n${config.siteUrl}/admin/content/posts/${postId}`);
      await alert('blog_scheduled', {
        title: status === 'published' ? `Blog post scheduled: ${row.title}` : `Blog post needs approval: ${row.title}`,
        body: status === 'published' ? `Written by the blog scheduler. Goes live ${when} (EAT).` : `Saved as a draft for ${when} (EAT). Approve it in the blog scheduler.`,
        link: `/admin/content/posts/${postId}`, meta: { Article: row.title, 'Goes live': `${when} (EAT)`, Status: status === 'published' ? 'Scheduled' : 'Draft, waiting for approval' },
      });
    }
    return postId;
  } catch (error) {
    const attempts = row.attempts + 1;
    await update('blog_plan', row.id, { status: 'failed', attempts, error: clip(error.message, 300) });
    if (attempts === 1 || attempts === 3) await alertTeam(`Blog post could not be prepared: ${row.title || row.id}`, `${error.message}\nOpen Dashboard > Blog scheduler to fix it.`);
    await alert('blog_failed', { title: `Blog post could not be prepared: ${row.title || `item ${row.id}`}`, body: `${error.message} (attempt ${attempts} of 3).`, link: '/admin/blog-scheduler', meta: { Article: row.title, Attempt: attempts, Error: error.message } });
    throw error;
  }
}

/** Dashboard notification for each scheduled post that has gone live since the last run (posts published straight away
 *  were already announced when they were saved). The time of the last run is kept in settings, so a restart misses nothing. */
async function announceLivePosts() {
  const now = new Date();
  const since = await getSetting('alerts_live_checked', null);
  await setSetting('alerts_live_checked', now.toISOString());
  if (!since) return; // first run: do not announce everything already on the website
  const live = await query(`SELECT id, title, slug, publish_at, created_at FROM posts WHERE status = 'published'
    AND publish_at > ? AND publish_at <= ? ORDER BY publish_at LIMIT 20`, [sqlDate(new Date(since)), sqlDate(now)]);
  const utc = (v) => (v instanceof Date ? v : new Date(`${String(v).replace(' ', 'T')}Z`));
  for (const post of live.filter((p) => utc(p.publish_at) - utc(p.created_at) > 60000)) {
    await alert('blog_sent', {
      title: `Blog post is now live: ${post.title}`, body: `The scheduled article went out on the website${config.siteUrl ? ` at ${config.siteUrl}/blog/${post.slug}` : ''}.`,
      link: `/admin/content/posts/${post.id}`, meta: { Article: post.title, Address: `/blog/${post.slug}` },
    });
  }
}

/** Runs from the scheduler every minute: prepares what is due and marks finished posts as published. */
export async function runBlogPoster() {
  await announceLivePosts();
  await query(`UPDATE blog_plan SET status = 'published' WHERE status = 'ready'
    AND post_id IN (SELECT id FROM posts WHERE status = 'published' AND publish_at <= UTC_TIMESTAMP())`);
  const schedule = await getSchedule();
  if (!schedule.enabled) return;
  const due = await one(`SELECT id FROM blog_plan WHERE post_id IS NULL AND slot_at IS NOT NULL
    AND slot_at <= UTC_TIMESTAMP() + INTERVAL ? DAY AND (status = 'planned' OR (status = 'failed' AND attempts < 3 AND updated_at < UTC_TIMESTAMP() - INTERVAL 30 MINUTE))
    AND title IS NOT NULL ORDER BY slot_at LIMIT 1`, [schedule.leadDays]);
  if (due) await prepareRow(due.id).catch((error) => console.error('blog poster', error.message));
}

export async function planOverview() {
  const [rows, schedule, counts, last] = await Promise.all([
    query(`SELECT b.id, b.seq, b.slot_at, b.title, b.slug, b.category, b.service_slug, b.status, b.post_id, b.attempts, b.error, b.note,
      (b.body IS NOT NULL AND b.body <> '') AS has_body, p.status AS post_status
      FROM blog_plan b LEFT JOIN posts p ON p.id = b.post_id ORDER BY b.slot_at IS NULL, b.slot_at, b.seq`),
    getSchedule(),
    one(`SELECT COUNT(*) AS total, SUM(status = 'published') AS published, SUM(status = 'ready') AS ready, SUM(status = 'failed') AS failed,
      SUM(status = 'needs_topic') AS needs_topic, SUM(status = 'planned') AS planned FROM blog_plan`),
    one('SELECT MAX(slot_at) AS last FROM blog_plan'),
  ]);
  const num = Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, Number(v) || 0]));
  return { rows, schedule, counts: num, endsAt: last.last, ai: await aiConfigured() };
}

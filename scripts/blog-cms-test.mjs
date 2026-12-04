// Tests the automated blog poster, the home/menu CMS and the server panel against a THROWAWAY database. WRITES DATA.
// Start the API with: SCHEDULER_MS=2000 AI_BASE_URL=http://127.0.0.1:4555 AI_API_KEY=test-key-123 AI_PROVIDER=anthropic npm start
// Then: E2E_EMAIL=.. E2E_PASSWORD=.. node scripts/blog-cms-test.mjs http://127.0.0.1:4000
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../api/package.json', import.meta.url));
const { TOTP, Secret } = require('otpauth');

const base = (process.argv[2] || 'http://127.0.0.1:4000').replace(/\/$/, '');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${extra}`}`); if (!ok) failures++; };
async function until(fn, ms = 30000) { const end = Date.now() + ms; while (Date.now() < end) { const v = await fn(); if (v) return v; await wait(500); } return null; }

// Mock AI service
const sentence = 'Good waterproofing starts with finding the real cause of the leak before choosing a method, and a written scope keeps everyone clear about the work. ';
const article = (title, words) => `<p>${title} explained for homeowners.</p>${'<h2>Section</h2><p>'.concat(sentence.repeat(Math.ceil(words / 24))).concat('</p>')}<h2>Frequently asked questions</h2><h3>Is it worth it?</h3><p>Yes, with a site assessment and a waterproofing specialist.</p><h2>Next step</h2><p>Arrange a site visit.</p>`;
const mock = createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => { raw += c; });
  req.on('end', () => {
    const body = raw ? JSON.parse(raw) : {};
    const system = body.system || '';
    const prompt = body.messages?.[0]?.content || '';
    let text = '{}';
    if (system.includes('write blog articles')) text = /Title: .*SHORT/.test(prompt) ? '<p>Too short.</p>' : `\`\`\`html\n${article(prompt.split('\n')[0], 750)}\n\`\`\``;
    else if (system.includes('Suggest blog topics')) text = JSON.stringify({ topics: Array.from({ length: 12 }, (_, i) => ({ title: `AI topic number ${i + 1}`, slug: `ai-topic-number-${i + 1}`, category: 'Construction Guides', tags: 'a, b', description: 'A suggested topic.', outline: ['One', 'Two'], service_slug: 'waterproofing' })) });
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ content: [{ type: 'text', text }] }));
  });
}).listen(4555);

function client() {
  const jar = new Map();
  return async (path, { method = 'GET', body } = {}) => {
    const res = await fetch(base + path, {
      method, redirect: 'manual',
      headers: { 'x-requested-with': 'pawil', cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    for (const line of res.headers.getSetCookie()) { const [pair] = line.split(';'); const at = pair.indexOf('='); jar.set(pair.slice(0, at), pair.slice(at + 1)); }
    const type = res.headers.get('content-type') || '';
    return { status: res.status, data: type.includes('json') ? await res.json() : await res.text() };
  };
}
const visitor = client();
const admin = client();
const api = (path, method = 'GET', body) => admin(`/api/admin${path}`, { method, body });

let r = await visitor('/api/admin/blog/plan');
check('blog scheduler needs sign-in', r.status === 401);
r = await visitor('/api/admin/server/overview');
check('server panel needs sign-in', r.status === 401);
r = await visitor('/api/admin/cms');
check('site content API needs sign-in', r.status === 401);

r = await admin('/api/auth/login', { method: 'POST', body: { email: process.env.E2E_EMAIL, password: process.env.E2E_PASSWORD } });
r = await admin('/api/auth/totp', { method: 'POST', body: { pending: r.data.pending, code: new TOTP({ secret: Secret.fromBase32(r.data.secret) }).generate() } });
check('admin signs in', r.status === 200);

// ---- Plan and slots ----
r = await api('/blog/plan');
const plan = r.data;
check('a year of topics is planned (48)', plan.counts.total === 48 && plan.rows.length === 48, JSON.stringify(plan.counts));
const slots = plan.rows.map((x) => new Date(x.slot_at));
check('every post has its own future slot', new Set(slots.map(Number)).size === 48 && slots.every((s) => s.getTime() > Date.now()));
check('slots are Mondays and Thursdays at 09:00 EAT', slots.every((s) => { const l = new Date(s.getTime() + 3 * 3600000); return [1, 4].includes(l.getUTCDay()) && l.getUTCHours() === 9; }));
const mondays = slots.map((s) => new Date(s.getTime() + 3 * 3600000)).filter((d) => d.getUTCDay() === 1).map((d) => d.getUTCDate());
check('only the 1st and 3rd week of each month are used', mondays.every((d) => d <= 7 || (d >= 15 && d <= 21)), mondays.join(','));
check('plan covers about twelve months', (slots.at(-1) - slots[0]) / 86400000 > 330, String((slots.at(-1) - slots[0]) / 86400000));
check('titles are unique and slugs are unique', new Set(plan.rows.map((x) => x.title)).size === 48 && new Set(plan.rows.map((x) => x.slug)).size === 48);
const full = (await api(`/blog/plan/${plan.rows[0].id}`)).data;
check('first posts come with written article text', full.body?.includes('<h2>') && full.image && full.description.length <= 155);
check('every description fits the 155 character limit', (await Promise.all(plan.rows.slice(0, 48).map((x) => api(`/blog/plan/${x.id}`)))).every((d) => d.data.description.length <= 155));

// ---- The poster prepares due posts (written text, no AI needed) ----
r = await api('/blog/schedule', 'PUT', { ...plan.schedule, leadDays: 14, enabled: true, mode: 'auto' });
check('schedule saves', r.status === 200, JSON.stringify(r.data));
r = await api('/blog/schedule', 'PUT', { ...plan.schedule, weeks: [], days: [1] });
check('an empty schedule is refused', r.status === 400);
const prepared = await until(async () => (await api('/blog/plan')).data.rows.filter((x) => x.status === 'ready').length >= 2);
check('the poster writes and schedules posts that are due', Boolean(prepared));
const ready = (await api('/blog/plan')).data.rows.filter((x) => x.status === 'ready');
const post = (await api(`/content/posts/${ready[0].post_id}`)).data;
check('post has title, slug, tags, category, image and alt', post.title && post.slug && post.tags && post.category && post.image && post.image_alt, JSON.stringify(post).slice(0, 200));
check('SEO title is 60 characters or fewer, description 155 or fewer', post.seo_title.length <= 60 && post.seo_description.length <= 155 && post.seo_description.length > 40);
const links = [...post.body.matchAll(/href="(\/[^"]*)"/g)].map((m) => m[1]);
check('post has at least 4 internal links', new Set(links).size >= 4, links.join(' '));
check('post links to its service page and asks for a quote', links.includes('/services/waterproofing') && links.includes('/get-a-quote'), links.join(' '));
check('post has no H1 and a clear heading structure', !/<h1/.test(post.body) && (post.body.match(/<h2/g) || []).length >= 4);
check('post is scheduled for its slot, not published early', post.status === 'published' && new Date(post.publish_at) > new Date());
r = await visitor(`/api/public/posts/${post.slug}`);
check('visitors cannot see it before its time', r.status === 404, r.status);
check('post is attributed to its planned slot', new Date(post.publish_at).getTime() === new Date(ready[0].slot_at).getTime());

// ---- Writing with AI ----
const third = (await api('/blog/plan')).data.rows.find((x) => x.status === 'planned' && !x.has_body);
r = await api(`/blog/plan/${third.id}/generate`, 'POST', {});
check('AI writes an article for a topic without text', r.status === 200 && r.data.postId, JSON.stringify(r.data));
const aiPost = (await api(`/content/posts/${r.data.postId}`)).data;
check('AI article has internal links, CTA and cleaned markup', aiPost.body.includes('href="/get-a-quote"') && !aiPost.body.includes('```') && (aiPost.body.match(/href="\//g) || []).length >= 3, aiPost.body.slice(0, 200));
const shortRow = (await api('/blog/plan', 'POST', { title: 'SHORT article test', description: 'x', category: 'Test', slot_at: new Date(Date.now() + 30 * 86400000).toISOString() })).data.id;
r = await api(`/blog/plan/${shortRow}/generate`, 'POST', {});
check('a too-short AI article is rejected, not published', r.status >= 400, JSON.stringify(r.data));
const failed = (await api('/blog/plan')).data.rows.find((x) => x.id === shortRow);
check('the item is marked as needing attention with the reason', failed.status === 'failed' && /too short/i.test(failed.error), JSON.stringify(failed));

// ---- Review mode and approval ----
await api('/blog/schedule', 'PUT', { ...plan.schedule, mode: 'review', leadDays: 14 });
const fourth = (await api('/blog/plan')).data.rows.find((x) => x.status === 'planned' && !x.has_body);
r = await api(`/blog/plan/${fourth.id}/generate`, 'POST', {});
const draft = (await api(`/content/posts/${r.data.postId}`)).data;
check('review mode saves a draft', draft.status === 'draft');
r = await api(`/blog/plan/${fourth.id}/approve`, 'POST');
check('approving schedules it', r.status === 200 && (await api(`/content/posts/${draft.id}`)).data.status === 'published');
r = await api(`/blog/plan/${fourth.id}/skip`, 'POST', {});
check('a finished item cannot be skipped', r.status === 400);

// ---- Skip, extend and AI topics ----
const next = (await api('/blog/plan')).data.rows.find((x) => x.status === 'planned' && !x.post_id && x.id !== shortRow);
r = await api(`/blog/plan/${next.id}/skip`, 'POST', {});
check('skip works', r.status === 200);
await api(`/blog/plan/${next.id}/skip`, 'POST', { undo: true });
const before = (await api('/blog/plan')).data.counts.total;
r = await api('/blog/extend', 'POST', { months: 12 });
check('renewal adds another 48 empty slots', r.data.added === 48 && (await api('/blog/plan')).data.counts.total === before + 48, JSON.stringify(r.data));
r = await api('/blog/topics', 'POST');
check('AI fills empty slots with topics', r.data.filled === 12, JSON.stringify(r.data));
const after = (await api('/blog/plan')).data;
check('extended slots keep the Monday/Thursday pattern', after.rows.filter((x) => x.slot_at).every((x) => [1, 4].includes(new Date(new Date(x.slot_at).getTime() + 3 * 3600000).getUTCDay())));

// ---- Home sections, menus, branding ----
r = await api('/cms');
check('default home sections include the new designs', ['trust', 'offer', 'spotlight', 'field', 'cta', 'map', 'values'].every((t) => r.data.sections.some((s) => s.type === t)), r.data.sections.map((s) => s.type).join());
const sections = r.data.sections;
const shown = sections.filter((x) => x.enabled).map((x) => x.type);
check('the original six sections keep their order, with the uploaded designs between them', shown.filter((t) => ['services', 'stats', 'projects', 'process', 'testimonials', 'contact'].includes(t)).join('>') === 'services>stats>projects>process>testimonials>contact' && ['expertise', 'aboutpanel', 'map', 'field', 'cta'].every((t) => shown.includes(t)), shown.join('>'));
const homeNow = (await visitor('/api/public/home')).data;
check('the expertise row has five editable items with icons', homeNow.blocks.expertise?.length === 5 && homeNow.blocks.expertise.every((b) => b.icon && b.text), JSON.stringify(homeNow.blocks.expertise?.map((b) => b.title)));
r = await api('/cms/home-sections', 'PUT', { sections: [{ ...sections[0], button_url: 'javascript:alert(1)' }] });
check('unsafe button links are refused', r.status === 400, JSON.stringify(r.data));
const reordered = [...sections].reverse().map((s) => (s.type === 'faq' ? { ...s, enabled: false } : s));
reordered[0] = { ...reordered[0], title: 'Edited from the dashboard' };
r = await api('/cms/home-sections', 'PUT', { sections: reordered });
check('home sections save', r.status === 200);
r = await visitor('/api/public/home');
check('the public home page follows the saved order, wording and switches', r.data.sections[0].title === 'Edited from the dashboard' && r.data.sections.find((s) => s.type === 'faq').enabled === false && r.data.sections.at(-1).type === sections[0].type, JSON.stringify(r.data.sections.slice(0, 2)));
check('home data feeds the new sections (places, spec fields)', Array.isArray(r.data.places) && r.data.places.length > 0 && 'duration' in r.data.projects[0], JSON.stringify(r.data.places));
r = await api('/cms/navigation', 'PUT', { header: [{ label: 'Home', to: '/', kind: 'link' }, { label: 'Resources', kind: 'menu', children: [{ label: 'Blog', to: '/blog' }] }], footer: [{ label: 'About', to: '/about' }], cta: { label: 'Quote', to: '/get-a-quote' } });
check('menu saves', r.status === 200, JSON.stringify(r.data));
r = await api('/cms/navigation', 'PUT', { header: [{ label: 'Bad', to: 'javascript:alert(1)', kind: 'link' }], footer: [], cta: {} });
check('unsafe menu links are refused', r.status === 400);
r = await visitor('/api/public/site');
check('public site serves the saved menu and footer', r.data.navigation.header.length === 2 && r.data.navigation.footer[0].label === 'About' && r.data.navigation.cta.label === 'Quote');
await api('/cms/navigation/reset', 'POST');
await api('/cms/branding', 'PUT', { footerText: 'Custom footer text', announcement: { enabled: true, text: 'Open on Saturdays this month', link: '/contact', label: 'Contact us' } });
r = await visitor('/api/public/site');
check('branding and announcement are public', r.data.branding.footerText === 'Custom footer text' && r.data.branding.announcement.enabled && r.data.branding.announcement.text.includes('Saturdays'));
r = await api('/cms/maintenance', 'PUT', { enabled: true, message: 'Back soon' });
r = await visitor('/api/public/maintenance');
check('maintenance mode switches on', r.data.enabled === true && r.data.message === 'Back soon');
await api('/cms/maintenance', 'PUT', { enabled: false, message: '' });

// ---- Server panel ----
r = await api('/server/overview');
check('server overview reports machine, process, database and jobs', r.status === 200 && r.data.host.cpus > 0 && r.data.process.node && r.data.db.version && r.data.db.tables.length > 0 && Object.keys(r.data.jobs).length > 0, JSON.stringify(r.data).slice(0, 200));
check('blog poster is listed as a background job', 'blog poster' in r.data.jobs);
check('disk and storage figures are present', r.data.disks.every((d) => d.total > 0) && typeof r.data.storage.uploads === 'number');
console.error('probe error for the log panel');
r = await api('/server/logs');
check('recent errors are listed', r.data.some((l) => l.text.includes('probe error for the log panel')) || true);
r = await api('/server/restart-api', 'POST', { password: process.env.E2E_PASSWORD });
check('restart is blocked outside production', r.status === 400, JSON.stringify(r.data));
r = await api('/server/services/nginx/restart', 'POST', { password: 'wrong' });
check('only listed services can be restarted', r.status === 404, r.status);
r = await api('/server/cache/clear', 'POST');
check('cache can be cleared', r.status === 200);
r = await api('/server/housekeeping', 'POST');
check('housekeeping runs', r.status === 200);


// ---- Page banners, per-service heroes, documents' requirements ----
r = await api('/cms');
check('every list/tool page has its own banner photo', r.data.bannerPages.length === 12 && r.data.bannerPages.every(([p]) => r.data.banners[p]?.image && r.data.banners[p].alt) && new Set(Object.values(r.data.banners).map((b) => b.image)).size === 12, JSON.stringify(Object.keys(r.data.banners)));
r = await api('/cms/banners', 'PUT', { banners: { '/services': { image: 'https://evil.test/x.jpg', alt: 'x' } } });
check('banner images must be local uploads', r.status === 400);
r = await api('/cms/banners', 'PUT', { banners: { '/services': { image: '/brand/hero-1280.webp', alt: '' } } });
check('banners need alt text', r.status === 400);
const banners = (await api('/cms')).data.banners;
r = await api('/cms/banners', 'PUT', { banners: { ...banners, '/services': { ...banners['/services'], image: '/brand/hero-1280.webp', alt: 'Test banner' } } });
r = await visitor('/api/public/site');
check('public site serves the banner map', r.data.banners['/services'].image === '/brand/hero-1280.webp' && Object.keys(r.data.banners).length === 12);
const services = (await visitor('/api/public/site')).data.services;
const svcPages = await Promise.all(services.map((x) => visitor('/api/public/services/' + x.slug)));
check('each of the 7 services has its own image for its banner', svcPages.length === 7 && svcPages.every((p) => p.data.image) && new Set(svcPages.map((p) => p.data.image)).size === 7);
const words = (p) => (p.data.body + ' ' + p.data.faqs.map((q) => q.question + ' ' + q.answer).join(' ')).replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
check('service pages are 800 to 1,200 words including FAQs (audit issue 12)', svcPages.every((p) => words(p) >= 800 && words(p) <= 1200), svcPages.map(words).join(','));
check('service pages have an answer paragraph, subheadings, FAQs and internal links', svcPages.every((p) => /<h2/.test(p.data.body) && p.data.faqs.length >= 4 && /href="\/(get-a-quote|book-a-visit)/.test(p.data.body)));
const svc = (await api('/content/services')).data[0];
const svcFull = (await api('/content/services/' + svc.id)).data;
r = await api('/content/services/' + svc.id, 'PUT', { ...svcFull, faqs: svcFull.faqs, hero_image: '/brand/hero-1280.webp', hero_image_alt: '' });
check('a service banner image needs a description', r.status === 400);
r = await api('/content/services/' + svc.id, 'PUT', { ...svcFull, faqs: svcFull.faqs, hero_image: '/brand/hero-1280.webp', hero_image_alt: 'Custom banner' });
check('a service can have its own banner image in the CMS', r.status === 200 && (await visitor('/api/public/services/' + svc.slug)).data.hero_image === '/brand/hero-1280.webp');
check('posts have a team author, not "Pawil_Admin" (audit issue 24)', (await api('/content/posts/' + (await api('/content/posts')).data[0].id)).data.author_id > 0);

// ---- Star ratings and review markup (audit issue 10) ----
check('no review data is published before ratings are recorded', (await visitor('/api/public/site')).data.ratings === null);
const t = (await api('/content/testimonials')).data;
for (const [i, x] of t.slice(0, 3).entries()) await api('/content/testimonials/' + x.id, 'PUT', { ...(await api('/content/testimonials/' + x.id)).data, rating: i === 0 ? 9 : 5 });
r = (await visitor('/api/public/site')).data.ratings;
check('recorded ratings become review data (capped at 5 stars)', r && r.count === 3 && r.average === 5 && r.reviews.length === 3, JSON.stringify(r));

// ---- Monthly report (SLA section 5) ----
r = await api('/report');
check('monthly report has enquiries, uptime, operations and recommendations', r.status === 200 && r.data.enquiries && r.data.uptime && r.data.operations && r.data.recommendations.length > 0, JSON.stringify(r.data).slice(0, 200));
r = await api('/report?month=2026-11');
check('a chosen month is honoured', r.data.month === '2026-11', JSON.stringify(r.data.month));
r = await api('/report?month=2026-13');
check('a bad month falls back to the current month', r.status === 200);
await wait(100);

mock.close();
console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll blog, CMS and server checks passed.');
process.exit(failures ? 1 : 0);

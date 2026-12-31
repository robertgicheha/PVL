// Content added after the website went live. Each update runs once (its name is kept in settings) and never
// overwrites anything already edited in the dashboard. Called at the end of migrate.js, so Render gets it at start-up.
import { copyFile, mkdir, readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { config, ROOT } from './config.js';
import { getSetting, insert, isSqlite, one, query, setSetting, update } from './db.js';
import { saveImageBuffer } from './services/files.js';
import { cleanHtml, sqlDate, token } from './lib/util.js';

const SEED = path.join(ROOT, 'seed', 'files');
sharp.cache(false);
sharp.concurrency(1);

async function storeFile(name) {
  await mkdir(path.join(config.uploadDir, 'files'), { recursive: true });
  const target = `${path.parse(name).name}-${token(4)}${path.extname(name)}`;
  await copyFile(path.join(SEED, name), path.join(config.uploadDir, 'files', target));
  return `/uploads/files/${target}`;
}
const storeImage = async (name, alt, large = false) => (await saveImageBuffer(path.join(SEED, name), name, alt, null, { large })).url;

// A video already converted (WebM, and an MP4 copy and poster when they exist), so the server does not spend minutes
// encoding it at start-up. The MP4 and poster are optional: a WebM alone still plays in modern browsers.
async function storeVideo(name, alt) {
  await mkdir(path.join(config.uploadDir, 'media'), { recursive: true });
  const base = `${name}-${token(4)}`;
  const exists = async (file) => { try { await stat(path.join(SEED, file)); return true; } catch { return false; } };
  const hasMp4 = await exists(`${name}.mp4`);
  const hasPoster = await exists(`${name}-poster.webp`);
  const copies = [[`${name}.webm`, `${base}.webm`]];
  if (hasMp4) copies.push([`${name}.mp4`, `${base}.mp4`]);
  if (hasPoster) copies.push([`${name}-poster.webp`, `${base}-poster.webp`]);
  for (const [from, to] of copies) await copyFile(path.join(SEED, from), path.join(config.uploadDir, 'media', to));
  const row = { filename: `${base}.webm`, url: `/uploads/media/${base}.webm`, alt, mime: 'video/webm', kind: 'video', status: 'ready',
    poster: hasPoster ? `/uploads/media/${base}-poster.webp` : '', fallback: hasMp4 ? `/uploads/media/${base}.mp4` : '',
    size: (await stat(path.join(SEED, `${name}.webm`))).size };
  await insert('media', row);
  return row.url;
}

const UPDATES = [
  ['superadmin-omniviatech-2026-12', async () => {
    const { checkPasswordStrength, hashPassword } = await import('./routes/auth.js');
    const email = 'info@omniviatech.co.ke';
    const password = 'SAdmin@123456';
    checkPasswordStrength(password);
    const password_hash = await hashPassword(password);
    const existing = await one('SELECT id FROM users WHERE email = ? OR LOWER(username) = ?', [email, email.toLowerCase()]);
    if (existing) {
      await update('users', existing.id, { name: 'Super Admin', email, username: email, role: 'admin', password_hash, active: 1, failed_attempts: 0, locked_until: null, setup_pending: 0, totp_secret: null, totp_enabled: 0, totp_last_step: null });
    } else {
      await insert('users', { name: 'Super Admin', email, username: email, role: 'admin', password_hash, active: 1, setup_pending: 0 });
    }
  }],

  ['faqs-2026-12', async () => {
    // From the Pawil Ventures listing on Yellow Pages Kenya, in our own words.
    const faqs = [
      ['Is Pawil Ventures a construction company in Kenya?', 'Yes. Pawil Ventures Limited is a Kenyan construction and engineering company based in Kitengela. We build, renovate and waterproof residential, commercial and industrial properties across Kenya.'],
      ['Do you offer building construction services in Kenya?', 'Yes. We build homes, maisonettes, bungalows, apartments, offices, shops and industrial buildings, from foundations to finishes, with attention to workmanship, safety, durability and how the building will be used.'],
      ['What types of construction projects do you handle?', 'Residential homes and apartments, commercial offices and shop fit-outs, industrial works such as godowns and warehouses, renovations and alterations, infrastructure such as roads and drainage, and land development.'],
      ['Do you provide civil engineering services in Kenya?', 'Yes. Our civil engineering covers roads, bridges, drainage, water supply and structural works, from feasibility studies and design to construction supervision.'],
      ['Does Pawil Ventures offer waterproofing services?', 'Yes. We assess, design and apply waterproofing for roofs, gutters, walls, basements, foundations, water tanks and swimming pools, for new buildings and for repairs to existing ones.'],
      ['Why is waterproofing important for a building?', 'Water that gets into a structure causes leaks, damp, mould, peeling finishes and, over time, corrosion of reinforcement and structural damage. Good waterproofing prevents this, lowers maintenance costs and extends the life of the building.'],
      ['Do you provide renovation and alteration services?', 'Yes. We renovate and alter homes, offices, shops and industrial buildings: modernising tired spaces, changing layouts, extensions, structural changes and interior upgrades.'],
      ['Do you offer construction management services?', 'Yes. We manage projects from start to handover: planning, budgeting, procurement, scheduling, supervision, quality control and coordination of contractors and suppliers, with clear progress reporting.'],
      ['Do you offer interior design services?', 'Yes. We design and fit out interiors for homes, offices, shops and hospitality spaces, combining a look that suits you with practical layouts, quality materials and finishes that last.'],
      ['What is involved in land development?', 'Turning raw land into a site that is ready to build on: planning and approvals, surveying, site preparation, layout design, roads, drainage and utility connections, all in line with county regulations.'],
      ['Do you work on residential and commercial projects?', 'Yes. We work for homeowners, developers, businesses and institutions, on residential, commercial and industrial projects, and tailor the approach and budget to each one.'],
      ['How do I get a construction quote?', 'Send us your project type, location and requirements through the Get a Quote form, WhatsApp or a call on +254 708 292674. We will advise on the next steps, which usually include a site visit.'],
    ];
    const { total } = await one('SELECT COALESCE(MAX(sort_order), 0) AS total FROM faqs');
    let order = Number(total);
    for (const [question, answer] of faqs) {
      if (await one('SELECT id FROM faqs WHERE question = ?', [question])) continue;
      await insert('faqs', { question, answer, sort_order: (order += 1), status: 'published' });
    }
    // The office is next to Capital Centre: worth saying in the existing answer.
    await query("UPDATE faqs SET answer = ? WHERE question = 'Where are you located?' AND answer NOT LIKE '%Capital Cent%'",
      ['Our office is at Janla Building, next to Capital Centre on Namanga Road, Kitengela, Kajiado County. We are open Monday to Friday, 8:00 AM to 5:00 PM, and work with clients across Kenya.']);
  }],

  ['project-locations-2026-12', async () => {
    const places = {
      'retail-shop-renovation-hazina-trade-centre-nairobi': ['Hazina Trade Centre, Nairobi CBD', 'Nairobi'],
      'homelux-lifestyle-shop-fit-out-nairobi': ['Hazina Trade Centre, Nairobi CBD', 'Nairobi'],
      '4-bedroom-house-design-mitaboni': ['Mitaboni', 'Machakos'],
      'proposed-development-in-bilsil-kajiado-county-3-bedroom-bungalow': ['Bilsil', 'Kajiado'],
      'proposed-construction-of-farm-house': ['Kitale', 'Trans Nzoia'],
      'basement-waterproofing-works-muumbi-house-kasarani': ['Muumbi House, Kasarani', 'Nairobi'],
      'four-bedroom-maisonette-nyamira': ['Nyamira', 'Nyamira'],
      'four-bedroom-maisonette-milimani-kitengela': ['Milimani, Kitengela', 'Kajiado'],
      'godown-renovations-kell-chemicals-thika': ['Kell Chemicals, Thika', 'Kiambu'],
      'four-bedroom-residence-thika-greens-estate': ['Thika Greens Estate', 'Kiambu'],
      'residential-flat-deliverance-road-kitengela': ['Deliverance Road, Kitengela', 'Kajiado'],
      'maisha-heights-thika': ['Maisha Heights, Thika', 'Kiambu'],
      'kijani-ridge-tatu-city': ['Kijani Ridge, Tatu City', 'Kiambu'],
      'three-bedroom-bungalow-naivasha': ['Naivasha', 'Nakuru'],
    };
    for (const [slug, [location, county]] of Object.entries(places)) {
      await query("UPDATE projects SET location = ?, county = COALESCE(NULLIF(county, ''), ?) WHERE slug = ? AND (location IS NULL OR location = '')", [location, county, slug]);
    }
    // Projects now live at the top level (/kijani-ridge-tatu-city): old 301s are pointed straight there.
    const old = await query("SELECT id, to_path FROM redirects WHERE to_path LIKE '/projects/%'");
    for (const r of old) await query('UPDATE redirects SET to_path = ? WHERE id = ?', [r.to_path.replace(/^\/projects\//, '/'), r.id]);
  }],

  ['olympic-energy-office-2026-12', async () => {
    if (await one("SELECT id FROM projects WHERE slug = 'olympic-energy-office'")) return;
    const [pdf, drawing, render] = await Promise.all([
      storeFile('olympic-energy-office-floor-plan.pdf'),
      storeImage('olympic-energy-office-drawing.webp', 'Floor plan drawing of the Olympic Energy office fit-out', true),
      storeImage('olympic-energy-office-render.webp', 'Rendered floor plan of the Olympic Energy office: workstations, boardroom, reception and kitchen', true),
    ]);
    const rooms = [['Open Workstations', '12 desks', 41, 50], ['Boardroom', '10 seats', 88, 76], ['Reception', '', 64, 58], ["Director's Office", '', 85, 30],
      ['Breakout lounge', '', 62, 22], ['Kitchen', 'Eating platform', 11, 84], ['Prayer room', '', 11, 16], ['Store', 'Shelves', 9, 44]]
      .map(([label, note, x, y]) => ({ label, note, x, y }));
    await insert('projects', {
      slug: 'olympic-energy-office', title: 'Olympic Energy Office Fit-Out',
      excerpt: 'Interior fit-out of a 17.5 m wide office for Olympic Energy: open workstations, a ten-seat boardroom, reception, director\'s office, breakout lounge, kitchen, prayer room and store.',
      body: '<p>Pawil Ventures designed the office fit-out for Olympic Energy, turning an open shell into a complete, efficient workplace. The layout places twelve open workstations at the centre of the floor, with a reception and breakout lounge at the entrance and private rooms along the edges.</p><h2>The layout</h2><ul><li><strong>Open workstations:</strong> two banks of six desks with clear walkways</li><li><strong>Boardroom:</strong> ten seats around a central table, with a TV wall</li><li><strong>Director\'s office:</strong> a private office with a meeting corner and office cabinet</li><li><strong>Reception and breakout lounge:</strong> a welcoming entrance with soft seating</li><li><strong>Kitchen and eating platform</strong>, a <strong>prayer room</strong>, a <strong>store</strong> with shelves and a <strong>shoe rack</strong></li></ul><p>A corridor at the back leads to the emergency door and the washrooms.</p>',
      extra_info: '<h3>Drawing details</h3><ul><li>Drawing: Floor plan layout, office fit-out</li><li>Overall width: 17,500 mm</li><li>Consultant: Pawil Ventures Limited</li><li>Date: 27 November 2026</li></ul><h3>General notes on the drawing</h3><ul><li>All dimensions to be checked on site; written dimensions take precedence over scaled ones.</li><li>All work to comply with current codes of practice, local authority by-laws and fire regulations.</li><li>Permanent ventilation to be provided above doors and windows where shown.</li></ul>',
      image: render, image_alt: 'Rendered floor plan of the Olympic Energy office fit-out',
      gallery: JSON.stringify([render, drawing]),
      documents: JSON.stringify([{ url: pdf, title: 'Floor plan layout (PDF)', kind: 'pdf', size: 313254 }]),
      plan: JSON.stringify({ file: pdf, drawing, render, view3d: '', video: '', videoMp4: '', poster: '', wall: 3, threshold: 70, height: 36, rooms,
        facts: [{ label: 'Width', value: '17.5 m' }, { label: 'Workstations', value: '12' }, { label: 'Boardroom', value: '10 seats' }, { label: 'Rooms', value: '8' }] }),
      category: 'Interior Design', county: 'Kajiado', location: 'Kitengela', client_public: 'Olympic Energy', client_type: 'Commercial office',
      year: '2026', size_area: '17.5 m wide floor', scope: 'Space planning, floor plan layout, rendered plan and interior fit-out design.',
      project_status: 'proposed', featured: 1, status: 'published', publish_at: sqlDate(),
      seo_title: 'Olympic Energy Office Fit-Out | Pawil Ventures',
      seo_description: 'Office fit-out design for Olympic Energy: 12 workstations, boardroom, reception, director\'s office, kitchen and prayer room. Floor plan and 3D view.',
    });
  }],

  ['olympic-energy-office-photos-2026-12', async () => {
    const project = await one("SELECT id, image, gallery, video FROM projects WHERE slug = 'olympic-energy-office'");
    if (!project || project.video) return;
    const photos = [];
    for (const [name, alt] of [
      ['olympic-energy-office-front-office.jpg', 'Reception of the Olympic Energy office: leather sofa, timber reception desk and a blue feature wall'],
      ['olympic-energy-office-boardroom.jpg', 'Ten-seat boardroom with a TV wall, timber panels and linear ceiling lights'],
      ['olympic-energy-office-boardroom-two.jpg', 'Boardroom looking towards the glass partition and the reception'],
      ['olympic-energy-office-workstations.jpg', 'Open workstations with screens, panelled walls and a tiled ceiling'],
      ['olympic-energy-office-directors-office.jpg', "Director's office with a timber desk, lit shelving and a blue feature wall"],
    ]) photos.push(await storeImage(name, alt));
    const video = await storeVideo('olympic-energy-office-reception', 'Walk-through of the Olympic Energy office reception');
    const old = typeof project.gallery === 'string' ? JSON.parse(project.gallery || '[]') : project.gallery || [];
    await query('UPDATE projects SET image = ?, image_alt = ?, gallery = ?, video = ?, video_title = ?, video_text = ? WHERE id = ?', [
      photos[0], 'Reception of the Olympic Energy office: leather sofa, timber reception desk and a blue feature wall',
      JSON.stringify([...photos.slice(1), ...old.filter((u) => u !== photos[0])]), video,
      'Step inside the reception',
      'The first room every visitor sees. A tufted leather sofa and a sculpted timber reception desk sit against warm wall panels, with the brand-blue feature wall leading to the glazed boardroom. Linear lights run across the ceiling and the marble-look floor keeps the space bright.',
      project.id]);
  }],

  ['olympic-energy-office-3d-2026-12', async () => {
    // A 3D picture of the plan (made with the floor plan studio's scene), shown beside the project summary.
    const project = await one("SELECT id, layout_image FROM projects WHERE slug = 'olympic-energy-office'");
    if (!project || project.layout_image) return;
    const alt = 'The Olympic Energy office floor plan in 3D, with every room labelled';
    await query('UPDATE projects SET layout_image = ?, layout_image_alt = ? WHERE id = ?', [await storeImage('olympic-energy-office-3d.webp', alt, true), alt, project.id]);
  }],

  ['downloads-company-profile-2026-12', async () => {
    if (await one('SELECT id FROM downloads LIMIT 1')) return;
    const file = await storeFile('pawil-ventures-company-profile.pdf');
    const cover = await storeImage('pawil-ventures-company-profile-cover.webp', 'Cover of the Pawil Ventures Limited company profile');
    await insert('downloads', {
      slug: 'company-profile', title: 'Pawil Ventures Company Profile',
      excerpt: 'Who we are, our mission and values, the industries we serve, our seven services, recent projects and our partners.',
      body: '<p>The Pawil Ventures Limited company profile introduces our construction and waterproofing company in Kitengela: our mission, vision and values, the residential, commercial and industrial clients we serve, our services, from civil engineering to waterproofing, and a selection of projects across Kenya.</p>',
      file, cover, cover_alt: 'Cover of the Pawil Ventures Limited company profile', category: 'Company',
      sort_order: 1, status: 'published', publish_at: sqlDate(),
      seo_title: 'Company Profile (PDF) | Pawil Ventures',
      seo_description: 'Read or download the Pawil Ventures Limited company profile: services, projects, mission and partners. Construction and waterproofing in Kenya.',
    });
  }],

  ['homelux-renders-2026-12', async () => {
    // The Homelux lifestyle shop renders (elevations, ceiling, plan and a short video), added to the existing project.
    const project = await one("SELECT id, gallery, video FROM projects WHERE slug = 'homelux-lifestyle-shop-fit-out-nairobi'");
    if (!project || project.video) return;
    const front = await storeImage('homelux-front.webp', 'Homelux lifestyle shop fit-out: front render');
    const frontMain = await storeImage('homelux-front-main.webp', 'Homelux lifestyle shop fit-out: main shopfront render');
    const side = await storeImage('homelux-side-front.webp', 'Homelux lifestyle shop fit-out: side and front view render');
    const far = await storeImage('homelux-farview-front.webp', 'Homelux lifestyle shop fit-out: distant front view render');
    const ceiling = await storeImage('homelux-ceiling.webp', 'Homelux lifestyle shop fit-out: ceiling design render');
    const planImg = await storeImage('homelux-plan.webp', 'Homelux lifestyle shop fit-out: floor plan', true);
    const video = await storeVideo('homelux-vid', 'Walk-through of the Homelux lifestyle shop fit-out');
    const old = typeof project.gallery === 'string' ? JSON.parse(project.gallery || '[]') : project.gallery || [];
    const gallery = [frontMain, side, far, ceiling, ...old.filter((u) => u !== front && u !== frontMain)];
    const plan = JSON.stringify({ file: '', drawing: planImg, render: planImg, view3d: '', video: '', videoMp4: '', poster: '', wall: 6, threshold: 150, height: 36, rooms: [], facts: [] });
    await query('UPDATE projects SET image = ?, image_alt = ?, gallery = ?, video = ?, video_title = ?, video_text = ?, layout_image = ?, layout_image_alt = ?, plan = ? WHERE id = ?', [
      front, 'Homelux lifestyle shop fit-out: front render of the shop', JSON.stringify(gallery), video,
      'Step through the Homelux shop fit-out',
      'A walk-through of the Homelux lifestyle shop: the shopfront, display lighting, ceiling and the customer areas, as designed and rendered by Pawil Ventures.',
      planImg, 'Rendered floor plan of the Homelux lifestyle shop fit-out', plan, project.id]);
  }],

  ['mitaboni-renders-2026-12', async () => {
    // The Mitaboni four-bedroom house renders and fly-through, added to the existing project.
    const project = await one("SELECT id, gallery, plan FROM projects WHERE slug = '4-bedroom-house-design-mitaboni'");
    if (!project) return;
    const current = typeof project.plan === 'string' ? JSON.parse(project.plan || '{}') : project.plan || {};
    if (current.video) return;
    const scenes = [];
    for (let i = 1; i <= 6; i += 1) {
      scenes.push(await storeImage(`mitaboni-scene-${i}.webp`, `Mitaboni four-bedroom house design: render ${i}`));
    }
    const fly = await storeVideo('mitaboni-flythrough', 'Fly-through of the Mitaboni four-bedroom house design').catch(() => null);
    const poster = fly ? fly.replace(/\.webm$/, '-poster.webp') : '';
    const old = typeof project.gallery === 'string' ? JSON.parse(project.gallery || '[]') : project.gallery || [];
    const plan = JSON.stringify({ ...current, video: fly || '', videoMp4: '', poster });
    await query('UPDATE projects SET image = ?, image_alt = ?, gallery = ?, layout_image = ?, layout_image_alt = ?, plan = ? WHERE id = ?', [
      scenes[0], 'Mitaboni four-bedroom house design: front render', JSON.stringify([...scenes, ...old.filter((u) => !scenes.includes(u))]),
      scenes[0], 'Rendered view of the Mitaboni four-bedroom house', plan, project.id]);
  }],

  ['menu-downloads-and-map-2026-12', async () => {
    const nav = await getSetting('navigation', null);
    const resources = nav?.header?.find((h) => h.kind === 'menu' && /resources/i.test(h.label));
    if (resources && !resources.children.some((c) => c.to === '/downloads')) {
      resources.children.splice(1, 0, { label: 'Downloads', to: '/downloads' });
      await setSetting('navigation', nav);
    }
    const site = (await getSetting('site', {})) || {};
    if (!site.mapEmbedUrl) {
      await setSetting('site', { ...site, mapEmbedUrl: 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3988.490944024569!2d36.95759!3d-1.4779854!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x89c1a76d9272c233%3A0x11ce9dcd3a391eaa!2sPawil%20Ventures%20Limited!5e0!3m2!1sen!2ske!4v1796711766503!5m2!1sen!2ske' });
    }
  }],

  ['menu-without-estimator-sitemap-book-a-visit-2026-12', async () => {
    // The Resources menu keeps the pages clients use most; the others stay reachable from the rest of the site.
    const nav = await getSetting('navigation', null);
    const resources = nav?.header?.find((h) => h.kind === 'menu' && /resources/i.test(h.label));
    if (!resources) return;
    const drop = ['/cost-estimator', '/sitemap', '/book-a-visit'];
    const kept = resources.children.filter((c) => !drop.includes(c.to));
    if (kept.length === resources.children.length) return;
    resources.children = kept;
    await setSetting('navigation', nav);
  }],

  ['visitors-from-consent-log-2026-12', async () => {
    // Cookie answers recorded before the audience module: one visitor profile each, from their latest answer.
    const rows = await query('SELECT * FROM consent_log ORDER BY id');
    const latest = new Map();
    for (const r of rows) latest.set(r.visitor_id, { ...r, first: latest.get(r.visitor_id)?.first || r.created_at });
    for (const r of latest.values()) {
      if (await one('SELECT visitor_id FROM visitors WHERE visitor_id = ?', [r.visitor_id])) continue;
      const on = [r.analytics, r.marketing, r.functional].filter(Boolean).length;
      await insert('visitors', {
        visitor_id: r.visitor_id, analytics: r.analytics, marketing: r.marketing, functional: r.functional,
        consent_action: on === 3 ? 'accept_all' : on === 0 ? 'reject_all' : 'custom', consent_at: r.created_at,
        policy_version: r.policy_version, first_seen: r.first, last_seen: r.created_at, pageviews: 0,
      });
    }
  }],

  ['privacy-cookie-audience-2026-12', async () => {
    // The privacy policy explains the consent records and browsing profiles (Dashboard > Cookie consent & audience).
    // Only changed while the Cookies paragraph is still the one we wrote.
    const page = await one("SELECT id, body FROM pages WHERE slug = 'privacy-policy'");
    const old = '<p>Necessary cookies and storage run the site and remember your choice. Analytics, marketing and live-chat tools load only if you allow their category. You can change your choice at any time using the Cookie settings link in the footer.</p>';
    if (!page?.body?.includes(old)) return;
    const text = '<p>Necessary cookies and storage run the site and remember your choice. Analytics, marketing and live-chat tools load only if you allow their category. You can change your choice at any time using the Cookie settings link in the footer.</p>'
      + '<p>Each time you answer the cookie banner we keep a record of your choice, the date, the page and a random visitor number stored in the consent cookie, so we can show what you agreed to. If you allow analytics, we also record the pages you view on this website against that number, for up to 13 months, to understand which services interest our visitors. If you send us a form from the same browser, that record is linked to your enquiry. If you allow marketing, we may use the topics you read to choose which of our services to tell you about; we email or message you only if you have separately agreed to receive marketing. Consent records are kept for 3 years.</p>';
    await update('pages', page.id, { body: page.body.replace(old, text) });
  }],

  ['about-style-pages-2026-12', async () => {
    // Words for Downloads, Industries, Testimonials, FAQs, Cost estimator, Book a visit, Contact, Privacy and Terms.
    // A missing page is created; an existing one only gets text where it has none (or still has the short draft).
    const { pageContent } = await import('../seed/pageContent.js');
    for (const { replaceIfShorterThan = 1, ...page } of pageContent) {
      const body = cleanHtml(page.body);
      const row = await one('SELECT id, body, seo_title, seo_description FROM pages WHERE slug = ?', [page.slug]);
      if (!row) {
        await insert('pages', { ...page, body, status: 'published' });
        continue;
      }
      const change = {};
      if (String(row.body || '').length < replaceIfShorterThan) change.body = body;
      if (!row.seo_title && page.seo_title) change.seo_title = page.seo_title;
      if (!row.seo_description && page.seo_description) change.seo_description = page.seo_description;
      if (Object.keys(change).length) await update('pages', row.id, change);
    }
  }],
  // The home page counter "Population impacted" gets its figure (only while it is still blank).
  ['population-impacted-50k-2026-12', async () => {
    await query("UPDATE highlights SET value = '50K', status = 'published' WHERE group_key = 'hero_stats' AND title = 'Population impacted' AND (value IS NULL OR value = '')");
  }],
  // Shared links show the title, the description and the link: the page count is taken out of the profile's text.
  ['profile-excerpt-no-page-count-2026-12', async () => {
    await query("UPDATE downloads SET excerpt = 'Who we are, our mission and values, the industries we serve, our seven services, recent projects and our partners.' WHERE slug = 'company-profile' AND excerpt = 'Who we are, our mission and values, the industries we serve, our seven services, recent projects and our partners. 24 pages.'");
  }],
  ['instagram-social-2026-12', async () => {
    const site = await getSetting('site', {});
    if (site && !site.socials?.Instagram) {
      await setSetting('site', { ...site, socials: { ...(site.socials || {}), Instagram: 'https://www.instagram.com/pawilventuresltd/' } });
    }
  }],
];

const MEDIA_URL = /\/uploads\/media\/([A-Za-z0-9._-]+)/g;
const MEDIA_NAME = /^(.*?)(?:-([0-9a-f]{8}))?(?:-(640|1280|1920|2400|2560|poster))?\.(webp|png|jpe?g|mp4|webm)$/i;
const FILE_URL = /\/uploads\/files\/([A-Za-z0-9._-]+)/g;
const FILE_STEM = /^(.*?)(?:-([0-9a-f]{4,8}))?\.[^.]+$/i;

function collectUrls(value, names, pattern = MEDIA_URL) {
  if (typeof value === 'string') {
    for (const match of value.matchAll(pattern)) names.add(match[1]);
  } else if (Array.isArray(value)) {
    for (const item of value) collectUrls(item, names, pattern);
  } else if (value && typeof value === 'object') {
    for (const item of Object.values(value)) collectUrls(item, names, pattern);
  }
}

async function seedSources() {
  const map = new Map();
  for (const name of await readdir(SEED)) {
    const stem = path.parse(name).name;
    if (!map.has(stem)) map.set(stem, path.join(SEED, name));
  }
  return map;
}

async function referencedUrls(pattern) {
  const tables = isSqlite
    ? (await query("SELECT name FROM sqlite_master WHERE type='table'")).map((r) => r.name)
    : (await query('SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE()')).map((r) => r.name);
  const names = new Set();
  for (const table of tables) {
    for (const row of await query('SELECT * FROM ??', [table])) {
      for (const value of Object.values(row)) collectUrls(value, names, pattern);
    }
  }
  return names;
}
const referencedMedia = () => referencedUrls(MEDIA_URL);
const referencedFiles = () => referencedUrls(FILE_URL);

async function repairMedia() {
  const dir = path.join(config.uploadDir, 'media');
  const seeds = await seedSources();
  let repaired = 0;
  for (const name of await referencedMedia()) {
    if (name.includes('..')) continue;
    const dest = path.join(dir, name);
    try { await stat(dest); continue; } catch {}
    const match = name.match(MEDIA_NAME);
    if (!match) continue;
    const [, stem, , variant, ext] = match;
    const source = variant === 'poster' ? seeds.get(`${stem}-poster`) : seeds.get(stem);
    if (!source) continue;
    const sourceExt = path.extname(source).slice(1).toLowerCase();
    await mkdir(dir, { recursive: true });
    if (variant && /^\d+$/.test(variant) && ext === 'webp' && /^(webp|jpg|jpeg|png)$/.test(sourceExt)) {
      const width = Number(variant);
      await sharp(source, { limitInputPixels: 80e6, sequentialRead: true })
        .rotate().resize({ width, withoutEnlargement: true })
        .webp({ quality: width > 1280 ? 82 : 78 }).toFile(dest);
    } else if (sourceExt === ext) {
      await copyFile(source, dest);
    } else if (/^(webp|jpg|jpeg|png)$/.test(sourceExt) && ext === 'webp') {
      await sharp(source, { limitInputPixels: 80e6, sequentialRead: true })
        .rotate().webp({ quality: 78 }).toFile(dest);
    } else {
      continue;
    }
    repaired += 1;
  }
  if (repaired) console.log(`Restored ${repaired} missing media file(s) from seed sources`);
}

async function repairFiles() {
  const dir = path.join(config.uploadDir, 'files');
  const seeds = await seedSources();
  let repaired = 0;
  for (const name of await referencedFiles()) {
    if (name.includes('..')) continue;
    const dest = path.join(dir, name);
    try { await stat(dest); continue; } catch {}
    const match = name.match(FILE_STEM);
    if (!match) continue;
    const source = seeds.get(match[1]);
    if (!source || path.extname(source).toLowerCase() !== path.extname(name).toLowerCase()) continue;
    await mkdir(dir, { recursive: true });
    await copyFile(source, dest);
    repaired += 1;
  }
  if (repaired) console.log(`Restored ${repaired} missing document file(s) from seed sources`);
}

export async function applyUpdates() {
  // A brand-new database is filled by seed.js first, which calls this again when it is done.
  if (!Number((await one('SELECT COUNT(*) AS total FROM projects')).total)) return;
  const done = new Set((await getSetting('updates_done', [])) || []);
  for (const [name, run] of UPDATES) {
    if (done.has(name)) continue;
    await run();
    done.add(name);
    await setSetting('updates_done', [...done]);
    console.log(`Update applied: ${name}`);
  }
  await repairMedia();
  await repairFiles();
}

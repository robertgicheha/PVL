// The site is a single-page app, so crawlers that do not run JavaScript (Bing, most AI answer engines)
// would see an empty page. This puts the title, description, canonical, social tags, structured data and
// the main text of each page into the HTML. The app replaces it as soon as it starts.
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const clip = (t, n) => (t && t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t || '');

const STATIC = {
  '/about': ['About Pawil Ventures | Construction in Kenya', 'Who we are, what we do and how we work.'],
  '/why-choose-us': ['Why Choose Pawil Ventures', 'What clients get when they build or waterproof with Pawil Ventures.'],
  '/services': ['Construction Services in Kenya | Pawil Ventures', 'Building contracting, civil engineering, management, interior design, land development, renovations and waterproofing.'],
  '/industries': ['Industries We Serve | Pawil Ventures', 'Residential, commercial, industrial and institutional construction in Kenya.'],
  '/projects': ['Construction Projects in Kenya | Pawil Ventures', 'Homes, shop fit-outs, industrial renovations and waterproofing projects by Pawil Ventures.'],
  '/blog': ['Construction Blog Kenya: Costs & Guides | Pawil', 'Guides on building costs, waterproofing, renovation, interiors and permits in Kenya.'],
  '/locations': ['Areas We Serve | Pawil Ventures', 'Construction and waterproofing in Nairobi, Kitengela, Thika, Kitale and beyond.'],
  '/testimonials': ['Client Testimonials | Pawil Ventures', 'What clients say about working with Pawil Ventures.'],
  '/contact': ['Contact Pawil Ventures | Kitengela & Nairobi', 'Call, WhatsApp or email Pawil Ventures. Office at Janla Building, Namanga Road, Kitengela.'],
  '/get-a-quote': ['Get a Construction Quote | Pawil Ventures', 'Request a quote for building, renovation, interiors, civil works or waterproofing.'],
  '/book-a-visit': ['Book a Site Visit or Consultation | Pawil Ventures', 'Choose a day and time for a site visit or consultation.'],
  '/cost-estimator': ['Construction Cost Estimator Kenya | Pawil Ventures', 'Get an indicative construction budget range by floor area, building type and finish level.'],
  '/faq': ['Construction FAQs | Pawil Ventures', 'Answers about services, quotes, site visits, office hours and location.'],
  '/privacy': ['Privacy Policy | Pawil Ventures', 'How Pawil Ventures collects and uses personal data.'],
  '/terms': ['Terms of Use | Pawil Ventures', 'Terms for using the Pawil Ventures website.'],
  '/sitemap': ['Sitemap | Pawil Ventures', 'Every page on the Pawil Ventures website.'],
  '/team': ['Our Team | Pawil Ventures', 'Meet the people behind Pawil Ventures projects.'],
  '/company-profile': ['Download Company Profile | Pawil Ventures', 'Download the Pawil Ventures Limited company profile.'],
  '/downloads': ['Downloads: Company Profile and Documents | Pawil Ventures', 'Read or download the Pawil Ventures company profile and other documents.'],
};
// The data each page asks the API for as it opens. The server puts it in the HTML, so the page can draw at once
// instead of waiting for these requests after the scripts have loaded (see server.js and nuxt-compat.js $fetch).
const photos = '/api/public/projects'; // pages that borrow project photos (usePagePhotos)
const PAGE_DATA = {
  '/': ['/api/public/home', photos],
  '/about': ['/api/public/pages/about', '/api/public/blocks', photos, '/api/public/team', '/api/public/downloads/company-profile'],
  '/why-choose-us': ['/api/public/pages/why-choose-us', '/api/public/blocks', photos, '/api/public/downloads/company-profile'],
  '/industries': ['/api/public/pages/industries', '/api/public/industries', photos],
  '/testimonials': ['/api/public/pages/testimonials', '/api/public/testimonials', '/api/public/blocks', photos],
  '/faq': ['/api/public/pages/faq', '/api/public/faqs', '/api/public/blocks', photos],
  '/contact': ['/api/public/pages/contact', photos],
  '/downloads': ['/api/public/pages/downloads', photos, '/api/public/downloads', '/api/public/downloads/company-profile'],
  '/privacy': ['/api/public/pages/privacy-policy', photos],
  '/terms': ['/api/public/pages/terms-and-conditions', photos],
  '/cost-estimator': ['/api/public/pages/cost-estimator', '/api/estimator', '/api/public/blocks', photos],
  '/book-a-visit': ['/api/public/pages/book-a-visit', '/api/public/blocks', photos],
  '/blog': ['/api/public/posts', '/api/public/blog-extras'],
  '/projects': [photos],
};
export function pageDataUrls(path) {
  if (PAGE_DATA[path]) return PAGE_DATA[path];
  if (STATIC[path]) return [];
  for (const [re, collection] of RECORDS) {
    const match = path.match(re);
    if (!match) continue;
    const own = `/api/public/${collection}/${encodeURIComponent(match[1])}`;
    return collection === 'posts' ? [own, '/api/public/blog-extras'] : [own];
  }
  return [];
}

const RECORDS = [
  [/^\/services\/([\w-]+)$/, 'services', 'Service'],
  [/^\/downloads\/([\w-]+)$/, 'downloads', 'DigitalDocument'],
  // Projects live at the root of the site: /olympic-energy-office. Checked after the fixed pages above.
  [/^\/([\w-]+)$/, 'projects', 'CreativeWork'],
  [/^\/blog\/([\w-]+)$/, 'posts', 'Article'],
  [/^\/industries\/([\w-]+)$/, 'industries', 'Service'],
  [/^\/locations\/([\w-]+)$/, 'locations', 'Service'],
  [/^\/p\/([\w-]+)$/, 'pages', 'WebPage'],
];

export async function describePage(path, api, base) {
  if (path === '/') {
    const home = await api('/api/public/home');
    const p = home.page || {};
    return { title: p.seo_title || 'Construction & Waterproofing in Kenya | Pawil Ventures', description: p.seo_description || p.excerpt, image: p.hero_image, h1: p.title, text: p.excerpt };
  }
  if (STATIC[path]) return { title: STATIC[path][0], description: STATIC[path][1], h1: STATIC[path][0].split('|')[0].trim(), text: STATIC[path][1] };
  for (const [re, collection, type] of RECORDS) {
    const match = path.match(re);
    if (!match) continue;
    const r = await api(`/api/public/${collection}/${encodeURIComponent(match[1])}`);
    const place = [r.location, r.county && `${r.county} County`].filter(Boolean).join(', ');
    const schema = type === 'Article'
      ? { '@type': 'Article', headline: r.title, datePublished: r.publish_at || r.published_at, image: r.image ? base + r.image : undefined, author: { '@type': 'Organization', name: 'Pawil Ventures' } }
      : type === 'CreativeWork'
        ? {
          '@type': 'CreativeWork', name: r.title, description: r.excerpt, url: base + path, genre: r.category || undefined,
          image: [r.image, ...(r.gallery || [])].filter(Boolean).slice(0, 6).map((src) => base + src),
          creator: { '@type': 'Organization', name: 'Pawil Ventures Limited', url: base }, dateModified: r.updated_at || undefined,
          locationCreated: place ? { '@type': 'Place', name: place, address: { '@type': 'PostalAddress', addressLocality: r.location || undefined, addressRegion: r.county || undefined, addressCountry: 'KE' } } : undefined,
        }
        : type === 'DigitalDocument'
          ? { '@type': 'DigitalDocument', name: r.title, description: r.excerpt, encodingFormat: 'application/pdf', contentUrl: base + r.file }
          : { '@type': type, name: r.title, description: r.excerpt };
    // Project facts go into the plain-HTML version too, for crawlers that do not run JavaScript.
    const facts = type === 'CreativeWork'
      ? `<ul>${[['Client', r.client_public], ['Location', place], ['Service', r.category], ['Size', r.size_area], ['Year', r.year]].filter(([, v]) => v).map(([k, v]) => `<li>${k}: ${esc(v)}</li>`).join('')}</ul>`
      : '';
    return {
      title: r.seo_title || r.title, description: r.seo_description || r.excerpt, image: r.og_image || r.image || r.cover, canonical: r.canonical_url, noindex: Boolean(r.noindex),
      type: type === 'Article' ? 'article' : 'website', h1: r.title, text: r.excerpt, body: facts + (r.builder_html || r.body || '') + (r.extra_info || ''), schema,
    };
  }
  return null;
}

export function injectHead(html, info, path, base, nonce) {
  const own = base + (path === '/' ? '/' : path);
  const url = info.canonical ? (info.canonical.startsWith('/') ? base + info.canonical : info.canonical) : own;
  const title = clip(info.title, 60);
  const description = clip(info.description, 155);
  const image = base + (info.image || '/brand/og.jpg');
  const meta = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}">`,
    `<link rel="canonical" href="${esc(url)}">`,
    `<meta name="robots" content="${info.noindex ? 'noindex, follow' : 'index, follow'}">`,
    `<meta property="og:title" content="${esc(title)}">`, `<meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:type" content="${info.type || 'website'}">`, `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${esc(image)}">`, '<meta property="og:site_name" content="Pawil Ventures">',
    '<meta name="twitter:card" content="summary_large_image">',
    ...(info.schema ? [`<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': [info.schema] }).replace(/</g, '\\u003c')}</script>`] : []),
  ].join('\n    ');
  const fallback = `<main id="seo-fallback"><h1>${esc(info.h1 || title)}</h1>${info.text ? `<p>${esc(info.text)}</p>` : ''}${info.body || ''}</main>`;
  return html
    .replace(/<title>[^<]*<\/title>/, meta)
    .replace('<div id="app"></div>', `<div id="app">${fallback}</div>`);
}

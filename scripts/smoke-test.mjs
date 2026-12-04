// Crawls a running site: every sitemap URL and internal link, one H1, title and description
// limits, alt attributes, valid JSON-LD, and every 301 from the old WordPress URLs.
// Usage: node scripts/smoke-test.mjs http://localhost:3000
const base = (process.argv[2] || 'http://localhost:3000').replace(/\/$/, '');
const problems = [];
const note = (url, text) => problems.push(`${url}: ${text}`);
const get = (path, options = {}) => fetch(base + path, { redirect: 'manual', ...options });
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

const sitemap = await (await get('/sitemap.xml')).text();
const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
  .filter((m) => !m[0].includes('image:')).map((m) => new URL(m[1]).pathname);
const links = new Set();
const assets = new Set();

for (const path of paths) {
  const res = await get(path);
  const html = await res.text();
  if (res.status !== 200) { note(path, `status ${res.status}`); continue; }
  const markup = html.replace(/<script\b[\s\S]*?<\/script>/g, '');
  const h1 = (markup.match(/<h1[\s>]/g) || []).length;
  if (h1 !== 1) note(path, `${h1} H1 elements`);
  const title = unescape(html.match(/<title>([^<]*)<\/title>/)?.[1] || '');
  if (!title || title.length > 60) note(path, `title length ${title.length}`);
  const description = unescape(html.match(/<meta name="description" content="([^"]*)"/)?.[1] || '');
  if (!description || description.length > 155) note(path, `description length ${description.length}`);
  if (!/rel="canonical"/.test(html)) note(path, 'no canonical');
  for (const tag of markup.match(/<img\b[^>]*>/g) || []) if (!/\salt(=|\s|>)/.test(tag)) note(path, 'img without alt');
  if (/href="#?"/.test(markup)) note(path, 'empty link');
  for (const block of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(block[1]); } catch { note(path, 'invalid JSON-LD'); }
  }
  if (!res.headers.get('content-security-policy')) note(path, 'no CSP header');
  for (const m of markup.matchAll(/href="(\/[^"#]*)"/g)) {
    const href = unescape(m[1]);
    if (!href.startsWith('//') && !href.startsWith('/_nuxt')) links.add(href);
  }
  for (const m of markup.matchAll(/(?:src="|[", ])(\/(?:uploads|brand)\/[^" ,]+)/g)) assets.add(m[1]);
}

for (const link of links) {
  const res = await fetch(base + link);
  if (res.status !== 200) note(link, `internal link returns ${res.status}`);
}
for (const asset of assets) {
  const res = await get(asset, { method: 'HEAD' });
  if (res.status !== 200) note(asset, `asset returns ${res.status}`);
}

const redirects = await (await fetch(`${base}/api/public/redirects`)).json();
for (const { from_path, to_path } of redirects) {
  for (const variant of [from_path, `${from_path}/`]) {
    if (/\.(xml)$/.test(from_path) && variant.endsWith('/')) continue;
    const res = await get(variant);
    if (res.status !== 301 || res.headers.get('location') !== to_path) {
      note(variant, `expected 301 to ${to_path}, got ${res.status} ${res.headers.get('location') || ''}`);
    }
  }
  const target = await fetch(base + to_path);
  if (target.status !== 200) note(to_path, `redirect target returns ${target.status}`);
}

for (const [path, expected] of [['/robots.txt', 200], ['/llms.txt', 200], ['/this-page-does-not-exist', 404], ['/blog/missing-post', 404], ['/services/missing', 404]]) {
  const res = await get(path, { headers: { accept: 'text/html' } });
  if (res.status !== expected) note(path, `expected ${expected}, got ${res.status}`);
}

console.log(`Pages: ${paths.length}  Links: ${links.size}  Assets: ${assets.size}  Redirects: ${redirects.length}`);
console.log(problems.length ? `${problems.length} problem(s):\n${problems.slice(0, 60).join('\n')}` : 'All checks passed.');
process.exit(problems.length ? 1 : 0);

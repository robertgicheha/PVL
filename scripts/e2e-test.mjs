// End-to-end behaviour test. WRITES DATA: run only against a throwaway database with a
// freshly seeded admin. Usage: E2E_EMAIL=.. E2E_PASSWORD=.. node scripts/e2e-test.mjs http://localhost:3000
import { createRequire } from 'node:module';
const require = createRequire(new URL('../api/package.json', import.meta.url));
const { TOTP, Secret } = require('otpauth');

const base = (process.argv[2] || 'http://localhost:3000').replace(/\/$/, '');
let failures = 0;
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${extra}`}`);
  if (!ok) failures++;
};

function client() {
  const jar = new Map();
  return async function call(path, { method = 'GET', body, headers = {}, form } = {}) {
    const res = await fetch(base + path, {
      method,
      redirect: 'manual',
      headers: {
        'x-requested-with': 'pawil',
        cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '),
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...headers,
      },
      body: form || (body ? JSON.stringify(body) : undefined),
    });
    for (const line of res.headers.getSetCookie()) {
      const [pair] = line.split(';');
      const at = pair.indexOf('=');
      jar.set(pair.slice(0, at), pair.slice(at + 1));
    }
    const type = res.headers.get('content-type') || '';
    const data = type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer());
    return { status: res.status, data, headers: res.headers, jar };
  };
}

const visitor = client();
const person = { name: 'Test Person', phone: '0712 345 678', email: 'test@example.test', consent: true, county: 'Kajiado', town: 'Kitengela', page: '/contact', source: 'google.com', device: 'mobile' };

// ---------- Public forms ----------
let r = await visitor('/api/leads', { method: 'POST', body: { ...person, type: 'contact', message: 'Leaking roof' } });
check('contact enquiry is accepted', r.status === 201 && /^PV-/.test(r.data.ref), JSON.stringify(r.data));
const quote = new FormData();
for (const [k, v] of Object.entries({ ...person, type: 'quote', service: 'Waterproofing Solutions in Kenya', message: 'Basement' })) quote.append(k, v);
quote.append('file', new Blob(['%PDF-1.4 test'], { type: 'application/pdf' }), 'drawing.pdf');
r = await visitor('/api/leads', { method: 'POST', form: quote });
check('quote with PDF attachment is accepted', r.status === 201, JSON.stringify(r.data));
const fake = new FormData();
for (const [k, v] of Object.entries({ ...person, type: 'quote' })) fake.append(k, v);
fake.append('file', new Blob(['<script>x</script>']), 'evil.pdf');
r = await visitor('/api/leads', { method: 'POST', form: fake });
check('file with wrong content is rejected', r.status === 400, r.status);
r = await visitor('/api/leads', { method: 'POST', body: { name: 'x' } });
check('invalid enquiry returns field errors', r.status === 400 && r.data.fields?.consent, JSON.stringify(r.data));
r = await visitor('/api/leads', { method: 'POST', body: person, headers: { 'x-requested-with': '', origin: 'https://evil.test' } });
check('cross-site POST is rejected', r.status === 403, r.status);


// ---------- Counties and towns ----------
r = await visitor('/api/public/geo/counties');
check('county list has all 47 counties', r.status === 200 && r.data.length === 47 && r.data[0].name === 'Mombasa' && r.data.at(-1).name === 'Nairobi', JSON.stringify(r.data.slice(0, 2)));
check('county list is cacheable', /max-age=86400/.test(r.headers.get('cache-control') || ''));
r = await visitor('/api/public/geo/counties/Kajiado/towns');
check('towns load for the chosen county', r.status === 200 && r.data.towns.some((t) => t.name === 'Kitengela') && !r.data.towns.some((t) => t.name === 'Thika'), JSON.stringify(r.data).slice(0, 120));
r = await visitor('/api/public/geo/counties/34/towns');
check('a county can also be asked for by its number', r.data.county === 'Kajiado');
r = await visitor('/api/public/geo/counties/Atlantis/towns');
check('an unknown county is a 404', r.status === 404);
// Validation of the place fields is covered by the unit tests (api/test/geo.test.js); the form rate limit here is tight.

const day = new Date(Date.now() + 5 * 86400000);
if (day.getUTCDay() === 0) day.setUTCDate(day.getUTCDate() + 1);
r = await visitor(`/api/slots?date=${day.toISOString().slice(0, 10)}`);
const slot = r.data[0];
check('booking slots are offered', r.status === 200 && slot, JSON.stringify(r.data));
r = await visitor('/api/bookings', { method: 'POST', body: { ...person, slot, location: 'Kitengela', kind: 'site_visit' } });
check('site visit can be booked', r.status === 201, JSON.stringify(r.data));
r = await visitor('/api/bookings', { method: 'POST', body: { ...person, slot, location: 'Kitengela' } });
check('same slot cannot be booked twice', r.status === 409, r.status);

r = await visitor('/api/estimate', { method: 'POST', body: { area: 150, type: 'Bungalow', finish: 'Standard' } });
check('estimator returns an unapproved sample range outside production', r.status === 200 && r.data.low < r.data.high && r.data.approved === false, JSON.stringify(r.data));
r = await visitor('/api/newsletter', { method: 'POST', body: { email: 'reader@example.test' } });
check('newsletter sign-up starts double opt-in', r.status === 201, JSON.stringify(r.data));
r = await visitor('/api/consent', { method: 'POST', body: { analytics: true, marketing: false, functional: false, visitorId: 'e2e', version: '1' } });
check('cookie consent is logged', r.status === 201, r.status);
await visitor('/api/track', { method: 'POST', body: { type: 'whatsapp_click', page: '/' } });
await visitor('/api/track', { method: 'POST', body: { type: 'ai_referral', referrer: 'https://chatgpt.com/', page: '/' } });
await fetch(`${base}/services/waterproofing`, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; GPTBot/1.1)' } });
r = await visitor('/api/internal/crawler', { method: 'POST', body: { bot: 'GPTBot' } });
check('internal crawler endpoint is not public', r.status === 404, r.status);

// ---------- Sign-in, 2FA ----------
const admin = client();
r = await admin('/api/admin/leads');
check('dashboard API needs sign-in', r.status === 401, r.status);
r = await admin('/api/auth/login', { method: 'POST', body: { email: process.env.E2E_EMAIL, password: 'wrong-password-123' } });
check('wrong password is refused', r.status === 401, r.status);
r = await admin('/api/auth/login', { method: 'POST', body: { email: process.env.E2E_EMAIL, password: process.env.E2E_PASSWORD } });
check('first sign-in forces 2FA enrolment', r.data.step === 'enrol' && r.data.qr, JSON.stringify(r.data).slice(0, 200));
check('no session before the 2FA code', !r.jar.has('pv_access'));
const code = new TOTP({ secret: Secret.fromBase32(r.data.secret) }).generate();
const pending = r.data.pending;
r = await admin('/api/auth/totp', { method: 'POST', body: { pending, code } });
check('valid 2FA code signs in', r.status === 200 && r.data.user.role === 'admin', JSON.stringify(r.data));
r = await client()('/api/auth/totp', { method: 'POST', body: { pending, code } });
check('a 2FA code cannot be replayed', r.status === 401, r.status);

// ---------- Leads CRM ----------
r = await admin('/api/admin/leads');
const lead = r.data.find((l) => l.type === 'quote');
check('every enquiry is stored with source and page', r.data.length >= 3 && lead.source === 'google.com' && lead.page === '/contact', JSON.stringify(lead));
r = await admin(`/api/admin/leads/${lead.id}`, { method: 'PATCH', body: { stage: 'contacted' } });
await admin(`/api/admin/leads/${lead.id}/notes`, { method: 'POST', body: { note: 'Called client' } });
r = await admin(`/api/admin/leads/${lead.id}`);
check('pipeline stage, notes and alert log are saved', r.data.stage === 'contacted' && r.data.notes.length === 1 && r.data.messages.length >= 2, JSON.stringify(r.data).slice(0, 300));
r = await admin('/api/admin/leads/export.xlsx');
check('Excel export downloads', r.status === 200 && r.data.subarray(0, 2).toString() === 'PK', r.status);
r = await admin(`/api/admin/leads/${lead.id}/attachment`);
check('attachment downloads for staff', r.status === 200 && r.data.toString().startsWith('%PDF'), r.status);
r = await admin('/api/admin/bookings');
r = await admin(`/api/admin/bookings/${r.data[0].id}`, { method: 'PATCH', body: { status: 'confirmed' } });
check('booking can be confirmed', r.status === 200, JSON.stringify(r.data));
r = await admin('/api/admin/overview');
check('overview shows pipeline and clicks', r.data.stages?.length > 0 && r.data.events.some((e) => e.type === 'whatsapp_click'), JSON.stringify(r.data).slice(0, 300));
await new Promise((resolve) => setTimeout(resolve, 1000));
r = await admin('/api/admin/geo');
check('GEO panel records AI crawler and AI referral', r.data.crawlers.some((c) => c.label === 'GPTBot') && r.data.referrals.some((c) => c.label === 'ChatGPT'), JSON.stringify(r.data).slice(0, 300));
for (const path of ['/api/admin/analytics', '/api/admin/security', '/api/admin/settings', '/api/admin/users', '/api/admin/media', '/api/admin/subscribers', '/api/admin/schema']) {
  r = await admin(path);
  check(`loads ${path}`, r.status === 200, `${r.status} ${JSON.stringify(r.data).slice(0, 200)}`);
}

// ---------- CMS: sanitising, scheduling, history, auto-301 ----------
const post = { title: 'E2E scheduled post', body: '<h1>Heading</h1><p>Text<script>alert(1)</script></p>', status: 'published', publish_at: new Date(Date.now() + 86400000).toISOString() };
r = await admin('/api/admin/content/posts', { method: 'POST', body: post });
const postId = r.data.id;
check('CMS creates a post', r.status === 201, JSON.stringify(r.data));
r = await visitor('/api/public/posts/e2e-scheduled-post');
check('scheduled post stays hidden until its time', r.status === 404, r.status);
r = await admin(`/api/admin/content/posts/${postId}`, { method: 'PUT', body: { ...post, publish_at: new Date(Date.now() - 60000).toISOString() } });
r = await visitor('/api/public/posts/e2e-scheduled-post');
check('due post is public, sanitised, with H1 demoted', r.status === 200 && !r.data.body.includes('script') && r.data.body.includes('<h2>'), JSON.stringify(r.data).slice(0, 300));
await admin(`/api/admin/content/posts/${postId}`, { method: 'PUT', body: { ...post, slug: 'e2e-renamed', publish_at: new Date(Date.now() - 60000).toISOString() } });
r = await visitor('/api/public/redirects');
check('renaming a live URL creates a 301', r.data.some((x) => x.from_path === '/blog/e2e-scheduled-post' && x.to_path === '/blog/e2e-renamed'));
r = await admin(`/api/admin/content/posts/${postId}/history`);
check('change history is kept', r.data.length >= 3, r.data.length);
r = await admin(`/api/admin/content/posts/${postId}`, { method: 'DELETE' });
check('CMS deletes a post', r.status === 200);
r = await admin('/api/admin/content/users');
check('generic CRUD cannot reach other tables', r.status === 404, r.status);
r = await visitor('/api/public/projects/kijani-ridge-tatu-city');
check('client name and phone are never public', r.status === 200 && !('client_phone' in r.data) && !('client_name' in r.data));

// Media upload
const png = await require('sharp')({ create: { width: 800, height: 600, channels: 3, background: '#0b9ee1' } }).png().toBuffer();
const media = new FormData();
media.append('alt', 'Test pixel');
media.append('file', new Blob([png], { type: 'image/png' }), 'pixel.png');
r = await admin('/api/admin/media', { method: 'POST', form: media });
check('image upload converts to WebP', r.status === 201 && r.data.url.endsWith('.webp'), JSON.stringify(r.data));
r = await visitor(r.data.url || '/nope');
check('uploaded image is served', r.status === 200, r.status);

// ---------- Roles and access removal ----------
r = await admin('/api/admin/users', { method: 'POST', body: { name: 'Sales Person', email: 'sales@example.test', role: 'sales', password: 'Sales-Password-123' } });
const salesId = r.data.id;
const sales = client();
r = await sales('/api/auth/login', { method: 'POST', body: { email: 'sales@example.test', password: 'Sales-Password-123' } });
r = await sales('/api/auth/totp', { method: 'POST', body: { pending: r.data.pending, code: new TOTP({ secret: Secret.fromBase32(r.data.secret) }).generate() } });
check('sales user signs in', r.status === 200, JSON.stringify(r.data));
check('sales can read leads', (await sales('/api/admin/leads')).status === 200);
check('sales cannot edit content', (await sales('/api/admin/content/posts')).status === 403);
check('sales cannot manage users', (await sales('/api/admin/users')).status === 403);
await admin(`/api/admin/users/${salesId}`, { method: 'PATCH', body: { active: false } });
check('disabling a user ends access immediately', (await sales('/api/admin/leads')).status === 401);

// Refresh-token rotation and reuse detection
const oldRefresh = (await admin('/api/auth/me')).jar.get('pv_refresh');
r = await admin('/api/auth/refresh', { method: 'POST' });
check('refresh rotates the token', r.status === 200 && r.jar.get('pv_refresh') !== oldRefresh, r.status);
r = await client()('/api/auth/refresh', { method: 'POST', headers: { cookie: `pv_refresh=${oldRefresh}` } });
check('reused refresh token is rejected', r.status === 401, r.status);
check('reuse revokes the live session too', (await admin('/api/admin/leads')).status === 401);

console.log(failures ? `\n${failures} check(s) failed` : '\nAll end-to-end checks passed');
process.exit(failures ? 1 : 0);

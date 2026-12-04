// Tests the CRM and marketing module against a THROWAWAY database. WRITES DATA.
// Start the API with: MAIL_TRANSPORT=outbox SCHEDULER_MS=2000 WHATSAPP_API_BASE=http://127.0.0.1:4555
//   AI_BASE_URL=http://127.0.0.1:4555 AI_API_KEY=test-key-123 AI_PROVIDER=anthropic WEB_ENV_FILE=<temp file> npm start
// Then: E2E_EMAIL=.. E2E_PASSWORD=.. node scripts/marketing-test.mjs http://127.0.0.1:4000
import { createHmac } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../api/package.json', import.meta.url));
const { TOTP, Secret } = require('otpauth');

const base = (process.argv[2] || 'http://127.0.0.1:4000').replace(/\/$/, '');
const outbox = new URL('../api/private/outbox.jsonl', import.meta.url);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${extra}`}`); if (!ok) failures++; };
const mails = async () => (await readFile(outbox, 'utf8').catch(() => '')).split('\n').filter(Boolean).map((l) => JSON.parse(l));
async function until(fn, ms = 20000) { const end = Date.now() + ms; while (Date.now() < end) { const v = await fn(); if (v) return v; await wait(500); } return null; }

// ---- Mock WhatsApp Cloud API and AI provider ----
const hits = [];
const mock = createServer((req, res) => {
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    hits.push({ url: req.url, body: body ? JSON.parse(body) : null, auth: req.headers.authorization });
    res.setHeader('content-type', 'application/json');
    if (req.url.includes('/messages') && !req.url.includes('/v1/messages')) return res.end(JSON.stringify({ messages: [{ id: `wamid.${hits.length}` }] }));
    if (req.url.startsWith('/v1/messages')) {
      return res.end(JSON.stringify({ content: [{ type: 'text', text: 'Here you go: {"subject":"Rainy season checks","preheader":"Quick tips","body":"<p>Hello {{first_name}}</p><script>alert(1)</script><p><a href=\\"https://example.test/x\\">Read</a></p>","subjects":["One","Two"],"text":"Hi, how can we help?"}' }] }));
    }
    res.end(JSON.stringify({ display_phone_number: '+254 700 000 000', verified_name: 'Pawil' }));
  });
}).listen(4555);

function client() {
  const jar = new Map();
  return async (path, { method = 'GET', body, headers = {}, raw } = {}) => {
    const res = await fetch(base + path, {
      method, redirect: 'manual',
      headers: { 'x-requested-with': 'pawil', cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), ...(body ? { 'content-type': 'application/json' } : {}), ...headers },
      body: raw ?? (body ? JSON.stringify(body) : undefined),
    });
    for (const line of res.headers.getSetCookie()) { const [pair] = line.split(';'); const at = pair.indexOf('='); jar.set(pair.slice(0, at), pair.slice(at + 1)); }
    const type = res.headers.get('content-type') || '';
    const data = type.includes('json') ? await res.json() : type.startsWith('text/') ? await res.text() : Buffer.from(await res.arrayBuffer());
    return { status: res.status, data, headers: res.headers };
  };
}

await rm(outbox, { force: true });
const visitor = client();
const admin = client();

// ---- Access control ----
let r = await visitor('/api/admin/marketing/contacts');
check('marketing API needs sign-in', r.status === 401, r.status);
r = await visitor('/api/admin/settings/runtime');
check('settings API needs sign-in', r.status === 401, r.status);

r = await admin('/api/auth/login', { method: 'POST', body: { email: process.env.E2E_EMAIL, password: process.env.E2E_PASSWORD } });
r = await admin('/api/auth/totp', { method: 'POST', body: { pending: r.data.pending, code: new TOTP({ secret: Secret.fromBase32(r.data.secret) }).generate() } });
check('admin signs in', r.status === 200, JSON.stringify(r.data));

// ---- Settings: secrets stay secret ----
r = await admin('/api/admin/settings/email', { method: 'PUT', body: { host: 'smtp.example.test', port: '587', user: 'mailer', pass: 'super-secret-pass', from: 'Pawil <info@example.test>', alertEmails: 'team@example.test', perMinute: '100', dailyCap: '1000' } });
check('email settings save', r.status === 200, JSON.stringify(r.data));
r = await admin('/api/admin/settings/whatsapp', { method: 'PUT', body: { token: 'EAAG-secret-token', phoneId: '12345', verifyToken: 'verify-me', appSecret: 'app-secret-xyz' } });
check('whatsapp settings save', r.status === 200);
r = await admin('/api/admin/settings/runtime');
check('secrets are never returned', r.data.email.passSet === true && !JSON.stringify(r.data).includes('super-secret-pass') && !JSON.stringify(r.data).includes('EAAG-secret-token') && !JSON.stringify(r.data).includes('app-secret-xyz'), JSON.stringify(r.data).slice(0, 300));
r = await admin('/api/admin/settings/email', { method: 'PUT', body: { host: 'smtp.example.test', port: '587', user: 'mailer', pass: '', from: 'Pawil <info@example.test>', alertEmails: 'team@example.test' } });
r = await admin('/api/admin/settings/runtime');
check('blank secret keeps the stored one', r.data.email.passSet === true);
r = await admin('/api/admin/settings/email', { method: 'PUT', body: { alertEmails: 'not-an-email' } });
check('bad alert email is rejected', r.status === 400);
r = await admin('/api/admin/settings/whatsapp/check', { method: 'POST' });
check('whatsapp connection check uses saved token', r.status === 200 && hits.some((h) => h.auth === 'Bearer EAAG-secret-token'), JSON.stringify(r.data));
r = await admin('/api/admin/settings/email/test', { method: 'POST', body: { to: 'owner@example.test' } });
check('test email is sent', r.status === 200 && (await mails()).some((m) => m.to === 'owner@example.test'), JSON.stringify(r.data));

// ---- Contacts ----
const post = (path, body) => admin(`/api/admin/marketing${path}`, { method: 'POST', body });
r = await post('/lists', { name: 'Clients 2026' });
const listId = r.data.id;
check('list created', r.status === 201);
r = await post('/contacts', { name: 'Amina Wanjiru', email: 'amina@example.test', phone: '0711000001', emailConsent: true, whatsappConsent: true, tags: ['Client'] });
const aminaId = r.data.id;
check('contact with consent created', r.status === 201, JSON.stringify(r.data));
r = await post('/contacts', { name: 'No Consent', email: 'noconsent@example.test', phone: '0711000002' });
const noConsentId = r.data.id;
r = await post('/contacts', { name: 'Amina Dup', email: 'AMINA@example.test' });
check('duplicate email is refused', r.status === 409, r.status);
r = await post('/contacts/import', { rows: [{ name: 'Brian Otieno', email: 'brian@example.test', phone: '0711000003', tags: 'vip;client' }, { name: 'Bad', email: 'nonsense' }], emailConsent: true, listIds: [listId], source: 'Test import' });
check('CSV import creates and skips', r.data.created === 1 && r.data.skipped === 1, JSON.stringify(r.data));
r = await admin('/api/admin/marketing/contacts?tag=client');
check('tag filter works', r.data.rows.length === 2, JSON.stringify(r.data.rows.map((c) => c.email)));
r = await admin(`/api/admin/marketing/contacts/${noConsentId}`);
check('enquiry-style contact is not subscribed', r.data.email_status === 'none');
r = await admin(`/api/admin/marketing/contacts/${noConsentId}`, { method: 'PUT', body: { name: 'No Consent', email: 'noconsent@example.test', emailStatus: 'subscribed' } });
check('subscribing needs consent confirmation', r.status === 400, r.status);
await post('/contacts', { name: '=cmd|calc', email: 'formula@example.test' });
r = await admin('/api/admin/marketing/contacts/export.csv');
check('CSV export neutralises formulas', String(r.data).includes(`"'=cmd|calc"`), String(r.data).slice(0, 200));

// ---- Public newsletter -> CRM ----
r = await visitor('/api/newsletter', { method: 'POST', body: { email: 'reader@example.test', page: '/' } });
const confirmMail = await until(async () => (await mails()).find((m) => m.to === 'reader@example.test'));
const confirmToken = confirmMail?.text.match(/token=([a-f0-9]+)/)?.[1];
check('double opt-in email is sent', Boolean(confirmToken), JSON.stringify(confirmMail));
r = await visitor('/api/newsletter/confirm', { method: 'POST', body: { token: confirmToken } });
r = await admin('/api/admin/marketing/contacts?q=reader@example.test');
check('confirming creates a subscribed contact', r.data.rows[0]?.email_status === 'subscribed', JSON.stringify(r.data.rows));

// ---- Email campaign ----
r = await post('/campaigns/audience-count', { audience: { all: true }, channel: 'email' });
check('audience counts only subscribed contacts', r.data.total === 3, JSON.stringify(r.data));
r = await post('/campaigns/audience-count', { audience: {}, channel: 'email' });
check('empty audience means nobody', r.data.total === 0);
r = await post('/campaigns', { name: 'Test blast', channel: 'email', subject: 'Hello {{first_name}}', body: '<p>Hi {{first_name}}</p><script>x()</script><p><a href="https://example.test/offer">Offer</a></p>', cta_label: 'Quote', cta_url: '/get-a-quote', audience: { all: true } });
const campaignId = r.data.id;
check('campaign created', r.status === 201, JSON.stringify(r.data));
r = await admin(`/api/admin/marketing/campaigns/${campaignId}`);
check('script tags are stripped from campaign HTML', !r.data.body.includes('<script'), r.data.body);
r = await post(`/campaigns/${campaignId}/test`, { to: 'tester@example.test' });
check('test send works', r.status === 200);
await rm(outbox, { force: true });
r = await post(`/campaigns/${campaignId}/send`, {});
check('campaign starts', r.status === 200 && r.data.total === 3, JSON.stringify(r.data));
const sentAll = await until(async () => (await mails()).filter((m) => /^Hello /.test(m.subject)).length >= 3);
check('three emails delivered (not to the unconsented contact)', sentAll && !(await mails()).some((m) => String(m.to).includes('noconsent@')));
const first = (await mails()).find((m) => String(m.to).includes('amina@example.test'));
check('merge tags are filled in', first?.subject === 'Hello Amina', first?.subject);
check('one-click unsubscribe headers present', /api\/t\/u\//.test(first?.headers?.['List-Unsubscribe'] || '') && first.headers['List-Unsubscribe-Post'] === 'List-Unsubscribe=One-Click');
const pixel = first.html.match(/\/api\/t\/o\/([a-f0-9]+)\.gif/);
const clickHref = first.html.match(/href="(http[^"]*\/api\/t\/c\/[^"]+)"/)?.[1]?.replace(/&amp;/g, '&');
check('open pixel and tracked links are in the email', Boolean(pixel && clickHref));
r = await visitor(`/api/t/o/${pixel[1]}.gif`);
check('open pixel returns a gif', r.status === 200 && r.headers.get('content-type') === 'image/gif');
r = await visitor(clickHref.replace(/^https?:\/\/[^/]+/, ''));
check('tracked click redirects to the real link', r.status === 302 && r.headers.get('location') === 'https://example.test/offer', `${r.status} ${r.headers.get('location')}`);
const tampered = clickHref.replace(/^https?:\/\/[^/]+/, '').replace(/u=[^&]+/, `u=${encodeURIComponent('https://evil.test')}`);
r = await visitor(tampered);
check('a tampered link is NOT followed (no open redirect)', r.status === 302 && r.headers.get('location') === '/', r.headers.get('location'));
await until(async () => (await admin(`/api/admin/marketing/campaigns/${campaignId}`)).data.status === 'sent');
r = await admin(`/api/admin/marketing/campaigns/${campaignId}`);
check('campaign finishes with open and click stats', r.data.status === 'sent' && r.data.stats.sent === 3 && r.data.stats.opened === 1 && r.data.stats.clicked === 1, JSON.stringify(r.data.stats));

// ---- Unsubscribe ----
const unsubToken = first.html.match(/newsletter\/unsubscribe\?token=([a-f0-9]+)/)[1];
r = await visitor('/api/newsletter/unsubscribe', { method: 'POST', body: { token: unsubToken } });
check('unsubscribe link works', r.status === 200, JSON.stringify(r.data));
r = await post('/campaigns/audience-count', { audience: { all: true }, channel: 'email' });
check('unsubscribed contact leaves the audience', r.data.total === 2, JSON.stringify(r.data));
r = await visitor(`/api/t/u/${unsubToken}`, { method: 'POST' });
check('one-click unsubscribe endpoint is public', r.status === 200);

// ---- WhatsApp campaign ----
hits.length = 0;
r = await post('/campaigns', { name: 'WA blast', channel: 'whatsapp', wa_text: 'Hello {{first_name}}, a note from Pawil.', audience: { all: true } });
const waCampaign = r.data.id;
r = await post(`/campaigns/${waCampaign}/send`, {});
check('whatsapp campaign targets only WhatsApp-consented contacts', r.status === 200 && r.data.total === 1, JSON.stringify(r.data));
const waSent = await until(async () => hits.find((h) => h.body?.type === 'text'));
check('WhatsApp message sent through the Cloud API with merge tags', waSent?.body?.to === '254711000001' && waSent.body.text.body === 'Hello Amina, a note from Pawil.', JSON.stringify(waSent));

// ---- WhatsApp webhook and inbox ----
r = await visitor('/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=abc123');
check('webhook verification answers the challenge', r.status === 200 && r.data === 'abc123', JSON.stringify(r.data));
r = await visitor('/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=abc123');
check('webhook verification rejects a wrong token', r.status === 403);
const inbound = JSON.stringify({ entry: [{ changes: [{ value: { contacts: [{ wa_id: '254722000009', profile: { name: 'Carol' } }], messages: [{ from: '254722000009', id: 'wamid.IN1', type: 'text', text: { body: 'How much for waterproofing?' } }] } }] }] });
const sig = `sha256=${createHmac('sha256', 'app-secret-xyz').update(inbound).digest('hex')}`;
r = await visitor('/api/webhooks/whatsapp', { method: 'POST', raw: inbound, headers: { 'content-type': 'application/json', 'x-hub-signature-256': 'sha256=bad', 'x-requested-with': '' } });
check('unsigned webhook is rejected', r.status === 403, r.status);
r = await visitor('/api/webhooks/whatsapp', { method: 'POST', raw: inbound, headers: { 'content-type': 'application/json', 'x-hub-signature-256': sig, 'x-requested-with': '' } });
check('signed webhook is accepted', r.status === 200, JSON.stringify(r.data));
await visitor('/api/webhooks/whatsapp', { method: 'POST', raw: inbound, headers: { 'content-type': 'application/json', 'x-hub-signature-256': sig, 'x-requested-with': '' } });
r = await admin('/api/admin/marketing/conversations');
const convo = r.data.find((c) => c.external_id === '254722000009');
check('inbound message opens a conversation (and a retry is not duplicated)', convo?.unread === 1 && convo.name === 'Carol', JSON.stringify(convo));
r = await admin(`/api/admin/marketing/contacts?q=254722000009`);
check('inbound sender became a contact', r.data.rows.length === 1 && r.data.rows[0].wa_opt_in === 0);
hits.length = 0;
r = await post(`/conversations/${convo.id}/reply`, { body: 'We will send a quote after a site visit.' });
check('staff reply goes out on WhatsApp', r.status === 201 && hits.some((h) => h.body?.text?.body?.startsWith('We will send')), JSON.stringify(r.data));
r = await admin(`/api/admin/marketing/conversations/${convo.id}`);
check('thread shows both messages and is marked read', r.data.messages.length === 2 && r.data.unread === 0 && r.data.windowOpen === true);
const statusHook = JSON.stringify({ entry: [{ changes: [{ value: { statuses: [{ id: 'wamid.IN1', status: 'read' }] } }] }] });
const outId = r.data.messages.find((m) => m.direction === 'out');
await visitor('/api/webhooks/whatsapp', { method: 'POST', raw: statusHook.replace('wamid.IN1', 'wamid.2'), headers: { 'content-type': 'application/json', 'x-hub-signature-256': `sha256=${createHmac('sha256', 'app-secret-xyz').update(statusHook.replace('wamid.IN1', 'wamid.2')).digest('hex')}`, 'x-requested-with': '' } });

// ---- Website chat ----
r = await visitor('/api/chat/start', { method: 'POST', body: { message: 'Hi' } });
check('chat is off until enabled', r.status === 404, r.status);
r = await admin('/api/admin/settings/chat', { method: 'PUT', body: { chatProvider: 'builtin', chatWelcome: 'Hi! How can we help?', chatOffline: 'Leave a message', tawkId: '', crispId: '' } });
check('chat settings save', r.status === 200);
r = await visitor('/api/public/site');
check('public site exposes chat provider but no secrets', r.data.chatProvider === 'builtin' && !('smtp' in r.data));
r = await visitor('/api/chat/start', { method: 'POST', body: { name: 'Dan', email: 'dan@example.test', message: 'Do you build in Kitale?' } });
const chat = r.data.visitor;
check('visitor starts a chat', r.status === 201 && chat?.length === 32, JSON.stringify(r.data));
r = await admin('/api/admin/marketing/conversations');
const webConvo = r.data.find((c) => c.channel === 'web');
check('chat appears in the inbox', webConvo?.preview === 'Do you build in Kitale?');
r = await post(`/conversations/${webConvo.id}/reply`, { body: 'Yes, we do.' });
r = await visitor(`/api/chat/poll?visitor=${chat}&after=0`);
check('visitor sees the staff reply when polling', r.data.length === 2 && r.data[1].direction === 'out' && r.data[1].body === 'Yes, we do.', JSON.stringify(r.data));
r = await visitor('/api/chat/poll?visitor=nonexistent');
check('unknown chat token is a 404', r.status === 404);

// ---- Automations ----
r = await admin('/api/admin/marketing/automations');
check('starter automations are seeded as drafts', r.data.length >= 2 && r.data.every((a) => a.status === 'draft'), JSON.stringify(r.data.map((a) => a.status)));
r = await post('/automations', { name: 'VIP welcome', trigger_type: 'tag_added', trigger_value: 'priority', steps: [{ type: 'add_tag', tag: 'automated' }, { type: 'send_email', subject: 'Welcome VIP {{first_name}}', body: '<p>Hello</p>' }, { type: 'wait', minutes: 1 }, { type: 'add_tag', tag: 'after-wait' }, { type: 'bogus' }] });
const autoId = r.data.id;
r = await admin(`/api/admin/marketing/automations/${autoId}`);
check('unknown step types are dropped', r.data.steps.length === 4, JSON.stringify(r.data.steps.map((s) => s.type)));
r = await post(`/automations/${autoId}/status`, { status: 'active' });
check('automation turns on', r.status === 200);
const brian = (await admin('/api/admin/marketing/contacts?q=brian@example.test')).data.rows[0];
await mails();
const before = (await mails()).length;
r = await admin('/api/admin/marketing/contacts/' + brian.id, { method: 'PUT', body: { name: brian.name, email: brian.email, phone: brian.phone, tags: ['client', 'priority'] } });
check('tagging a contact', r.status === 200, JSON.stringify(r.data));
const welcome = await until(async () => (await mails()).slice(before).find((m) => /Welcome VIP Brian/.test(m.subject)));
check('tag trigger starts the automation and sends its email', Boolean(welcome));
r = await admin(`/api/admin/marketing/contacts/${brian.id}`);
check('automation step added a tag', r.data.tags.includes('automated'), JSON.stringify(r.data.tags));
const finishedWait = await until(async () => (await admin(`/api/admin/marketing/contacts/${brian.id}`)).data.tags.includes('after-wait'), 90000);
check('wait step resumes later and finishes the run', Boolean(finishedWait));
r = await admin(`/api/admin/marketing/automations/${autoId}`);
check('run is recorded as done with a log', r.data.runs[0]?.status === 'done' && r.data.runs[0].log.includes('send_email: sent'), JSON.stringify(r.data.runs[0]));
r = await admin('/api/admin/marketing/contacts/' + brian.id, { method: 'PUT', body: { name: brian.name, email: brian.email, phone: brian.phone, tags: ['client'] } });
r = await admin('/api/admin/marketing/contacts/' + brian.id, { method: 'PUT', body: { name: brian.name, email: brian.email, phone: brian.phone, tags: ['client', 'priority'] } });
await wait(3000);
check('a person enters an automation only once', (await mails()).filter((m) => /Welcome VIP Brian/.test(m.subject)).length === 1);

// ---- AI ----
r = await post('/ai/generate', { kind: 'email', prompt: 'Rainy season waterproofing reminder' });
check('AI drafts an email', r.status === 200 && r.data.subject === 'Rainy season checks', JSON.stringify(r.data));
check('AI HTML is sanitised before it reaches the editor', !r.data.body.includes('<script') && r.data.body.includes('Hello {{first_name}}'), r.data.body);
r = await post('/ai/generate', { kind: 'nonsense', prompt: 'x' });
check('unknown AI request is refused', r.status === 400);
r = await post('/ai/generate', { kind: 'reply', prompt: 'Reply', history: [{ direction: 'in', body: 'Hello' }] });
check('AI suggests a reply', r.data.text === 'Hi, how can we help?', JSON.stringify(r.data));
check('AI request carried the saved key', hits.some((h) => h.url.startsWith('/v1/messages')));

// ---- .env editor ----
r = await admin('/api/admin/settings/env');
check('env editor lists both files, secrets masked', r.data.api.fields.some((f) => f.key === 'JWT_SECRET' && f.secret && !('value' in f)) && r.data.web.fields.length === 3, JSON.stringify(r.data.web).slice(0, 200));
r = await admin('/api/admin/settings/env', { method: 'PUT', body: { password: 'wrong', web: { NUXT_API_BASE: 'http://127.0.0.1:4001' } } });
check('env editor needs the password', r.status === 403, r.status);
r = await admin('/api/admin/settings/env', { method: 'PUT', body: { password: process.env.E2E_PASSWORD, api: { JWT_SECRET: 'short' } } });
check('short secrets are refused', r.status === 400);
r = await admin('/api/admin/settings/env', { method: 'PUT', body: { password: process.env.E2E_PASSWORD, api: { DATA_KEY: 'x'.repeat(40) } } });
check('changing DATA_KEY needs explicit confirmation', r.status === 400);
r = await admin('/api/admin/settings/env', { method: 'PUT', body: { password: process.env.E2E_PASSWORD, web: { NUXT_API_BASE: 'http://127.0.0.1:4001\nEVIL=1' } } });
check('line breaks cannot be injected', r.status === 400);
await writeFile(process.env.WEB_ENV_FILE || new URL('../api/private/web.env', import.meta.url), '# keep me\nNUXT_API_BASE=http://127.0.0.1:4000\n');
r = await admin('/api/admin/settings/env', { method: 'PUT', body: { password: process.env.E2E_PASSWORD, web: { NUXT_API_BASE: 'http://127.0.0.1:4001' } } });
const written = await readFile(process.env.WEB_ENV_FILE || new URL('../api/private/web.env', import.meta.url), 'utf8');
check('env value is updated and comments are kept', r.status === 200 && written.includes('NUXT_API_BASE=http://127.0.0.1:4001') && written.includes('# keep me'), written);

mock.close();
console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll marketing checks passed.');
process.exit(failures ? 1 : 0);

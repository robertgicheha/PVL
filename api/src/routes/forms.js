// Visitor-facing writes. Every enquiry is saved before any notification is attempted,
// with its source, page and time (SLA: "no enquiry lost").
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import { config } from '../config.js';
import { getSetting, insert, one, query, update } from '../db.js';
import { limiter } from '../middleware.js';
import { AI_BOTS, aiEngineFromReferrer, estimate, slotsForDate } from '../lib/rules.js';
import { clip, formatEAT, HttpError, isEmail, normalisePhone, sha256, sqlDate, token } from '../lib/util.js';
import { verifyTurnstile } from '../services/integrations.js';
import { readPlace } from '../lib/geo.js';
import { addToList, defaultList, logActivity, unsubscribeContact, upsertContact } from '../services/crm.js';
import { fireTrigger } from '../services/automations.js';
import { alertTeam, notify } from '../services/notify.js';
import { alert } from '../services/alerts.js';
import { countDaily, linkVisitor, recordConsent, recordPageview } from '../services/visitors.js';

const router = Router();
const formLimit = limiter(8, 10);
const trackLimit = limiter(120, 10);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1, fields: 30 } });

const FILE_TYPES = {
  pdf: (b) => b.subarray(0, 4).toString() === '%PDF',
  jpg: (b) => b[0] === 0xff && b[1] === 0xd8,
  png: (b) => b.subarray(1, 4).toString() === 'PNG',
};

/** Accepts only files whose content matches their extension; stored outside the web root. */
async function saveAttachment(file) {
  if (!file) return null;
  const ext = path.extname(file.originalname).slice(1).toLowerCase().replace('jpeg', 'jpg');
  if (!FILE_TYPES[ext]?.(file.buffer)) {
    throw new HttpError(400, 'Upload a PDF, JPG or PNG file', { file: 'PDF, JPG or PNG only' });
  }
  await mkdir(config.privateDir, { recursive: true });
  const name = `lead-${token(16)}.${ext}`;
  await writeFile(path.join(config.privateDir, name), file.buffer);
  return name;
}

/** Honeypot, then Turnstile. Returns false for bots that filled the hidden field. */
async function human(req) {
  if (req.body.website) return false;
  await verifyTurnstile(req.body.turnstile, req.ip);
  return true;
}

function tracking(body) {
  let utm = body.utm;
  if (typeof utm === 'string') {
    try { utm = JSON.parse(utm); } catch { utm = null; }
  }
  const safe = utm && typeof utm === 'object'
    ? Object.fromEntries(['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content']
      .filter((k) => utm[k]).map((k) => [k, clip(utm[k], 100)]))
    : {};
  return {
    source: clip(body.source, 190) || safe.utm_source || 'direct',
    page: clip(body.page, 300) || '/',
    device: ['mobile', 'tablet', 'desktop'].includes(body.device) ? body.device : 'unknown',
    utm: Object.keys(safe).length ? JSON.stringify(safe) : null,
  };
}

function contactFields(body, { needPhone = true } = {}) {
  const name = clip(body.name, 120);
  const email = clip(body.email, 190).toLowerCase();
  const phone = body.phone ? normalisePhone(body.phone) : null;
  const fields = {};
  if (name.length < 2) fields.name = 'Enter your name';
  if (email && !isEmail(email)) fields.email = 'Enter a valid email';
  if (body.phone && !phone) fields.phone = 'Enter a valid phone number';
  if (needPhone && !body.phone) fields.phone = 'Enter your phone number';
  if (!needPhone && !email && !phone) fields.email = 'Enter an email or phone number';
  if (body.consent !== true && body.consent !== 'true') fields.consent = 'Please agree so we can contact you';
  if (Object.keys(fields).length) throw new HttpError(400, 'Please check the highlighted fields', fields);
  return { name, email: email || null, phone };
}

async function createLead(req, type, extra) {
  // Quote and booking requests must say where the site is: county first, then a town in that county.
  const place = readPlace(req.body, { required: ['quote', 'booking'].includes(type) });
  const data = {
    ref: `PV-${token(4).toUpperCase()}`, type, ip: req.ip, ...tracking(req.body), ...extra,
    service: clip(req.body.service, 100) || null,
    ...place,
    message: clip(req.body.message, 4000) || null,
    budget: clip(req.body.budget, 80) || null,
    details: extra.details ? JSON.stringify(extra.details) : null,
    visitor_id: /^[\w-]{8,64}$/.test(String(req.body.visitorId || '')) ? String(req.body.visitorId) : null,
  };
  const id = await insert('leads', data);
  // Every enquiry becomes (or updates) a CRM contact. This is not marketing consent.
  upsertContact({ name: data.name, email: data.email, phone: data.phone, source: `Website ${type}`, tags: ['lead', type] })
    .then(async (found) => {
      if (!found) return;
      await logActivity(found.contact.id, 'lead', `${type} enquiry ${data.ref}`);
      await linkVisitor(data.visitor_id, found.contact.id);
      await fireTrigger('lead_created', found.contact.id, {});
      if (type === 'booking') await fireTrigger('booking_created', found.contact.id, {});
    }).catch((error) => console.error('crm', error.message));
  const lines = [
    `Ref: ${data.ref}`, `Name: ${data.name}`, `Phone: ${data.phone ? `+${data.phone}` : '-'}`,
    `Email: ${data.email || '-'}`, `Service: ${data.service || '-'}`, `Location: ${data.location || '-'}`,
    `Message: ${data.message || '-'}`, `Page: ${data.page} (source: ${data.source})`,
    `Open: ${config.siteUrl}/admin/leads?id=${id}`,
  ];
  await alertTeam(`New ${type} enquiry from ${data.name}`, lines.join('\n'), id);
  if (type !== 'booking') { // bookings get their own notification once the time is saved
    await alert('lead_new', {
      title: `New ${type} enquiry from ${data.name}`, body: data.message ? clip(data.message, 300) : `${data.service || 'No service chosen'}${data.location ? `, ${data.location}` : ''}.`,
      link: `/admin/leads?id=${id}`, meta: { Reference: data.ref, Name: data.name, Phone: data.phone ? `+${data.phone}` : '', Email: data.email, Service: data.service, Location: data.location, Page: data.page, Source: data.source },
    });
  }
  if (data.email) {
    await notify({
      channel: 'email', recipient: data.email, leadId: id,
      subject: `We received your enquiry (${data.ref})`,
      body: `Hello ${data.name},\n\nThank you for contacting Pawil Ventures. Your reference is ${data.ref}. Our team will be in touch during office hours (Monday to Friday, 8:00 AM to 5:00 PM).\n\nPawil Ventures Limited`,
    });
  }
  return { id, ref: data.ref, location: data.location };
}

router.post('/leads', formLimit, upload.single('file'), async (req, res) => {
  if (!(await human(req))) return res.json({ ref: 'PV-RECEIVED' });
  const type = ['quote', 'contact', 'callback'].includes(req.body.type) ? req.body.type : 'contact';
  const contact = contactFields(req.body, { needPhone: type !== 'contact' });
  readPlace(req.body, { required: type === 'quote' }); // check the place before saving any upload
  const attachment = await saveAttachment(req.file);
  const details = Object.fromEntries(['projectType', 'timeline', 'plotStatus', 'preferredTime']
    .filter((k) => req.body[k]).map((k) => [k, clip(req.body[k], 120)]));
  const lead = await createLead(req, type, { ...contact, attachment, details });
  res.status(201).json({ ref: lead.ref });
});

router.get('/slots', trackLimit, async (req, res) => {
  const slots = slotsForDate(String(req.query.date || ''));
  const taken = slots.length
    ? await query('SELECT active_slot FROM bookings WHERE active_slot IN (?)', [slots.map((s) => sqlDate(s))])
    : [];
  const busy = new Set(taken.map((r) => new Date(r.active_slot).getTime()));
  res.json(slots.filter((s) => !busy.has(s.getTime())).map((s) => s.toISOString()));
});

// A comment on a blog post. It waits for approval (status 'draft') and the team is notified.
router.post('/comments', formLimit, async (req, res) => {
  if (!(await human(req))) return res.json({ ok: true });
  const post = await one("SELECT id, title, slug FROM posts WHERE slug = ? AND status = 'published'", [clip(req.body.slug, 190)]);
  if (!post) throw new HttpError(404, 'That article was not found');
  const name = clip(req.body.name, 120);
  const email = clip(req.body.email, 190).toLowerCase();
  const body = clip(req.body.body, 3000);
  const fields = {};
  if (!name) fields.name = 'Enter your name';
  if (email && !isEmail(email)) fields.email = 'Enter a valid email, or leave it empty';
  if (body.length < 3) fields.body = 'Write your comment';
  if ((body.match(/https?:\/\//g) || []).length > 2) fields.body = 'Please include no more than two links';
  if (Object.keys(fields).length) throw new HttpError(400, 'Please check the highlighted fields', fields);
  const commentId = await insert('comments', { post_id: post.id, name, email: email || null, body, ip: clip(req.ip, 64) });
  await alert('comment_new', {
    title: `New comment from ${name} on "${post.title}"`, body: clip(body, 300), link: `/admin/content/comments/${commentId}`,
    meta: { Article: post.title, Name: name, Email: email, Comment: body, Address: `/blog/${post.slug}` },
  });
  res.status(201).json({ ok: true, message: 'Thank you. Your comment will appear once it has been approved.' });
});

router.post('/bookings', formLimit, async (req, res) => {
  if (!(await human(req))) return res.json({ ref: 'PV-RECEIVED' });
  const contact = contactFields(req.body);
  const kind = req.body.kind === 'consultation' ? 'consultation' : 'site_visit';
  const slot = new Date(String(req.body.slot || ''));
  const day = Number.isNaN(slot.getTime()) ? '' : new Date(slot.getTime() + 3 * 3600000).toISOString().slice(0, 10);
  if (!slotsForDate(day).some((s) => s.getTime() === slot.getTime())) {
    throw new HttpError(400, 'Choose one of the available times', { slot: 'Choose a time' });
  }
  if (await one('SELECT id FROM bookings WHERE active_slot = ?', [sqlDate(slot)])) {
    throw new HttpError(409, 'That time has just been booked. Please choose another.');
  }
  const lead = await createLead(req, 'booking', { ...contact, details: { kind, slot: slot.toISOString() } });
  try {
    await insert('bookings', { lead_id: lead.id, kind, slot: sqlDate(slot), location: lead.location });
    await alert('booking_new', {
      title: `New ${kind === 'consultation' ? 'consultation' : 'site visit'} booked by ${contact.name || 'a visitor'}`, body: `${formatEAT(slot)} (EAT)${lead.location ? `, ${lead.location}` : ''}.`,
      link: `/admin/leads?id=${lead.id}`, meta: { Reference: lead.ref, Name: contact.name, When: `${formatEAT(slot)} (EAT)`, Kind: kind.replace('_', ' '), Location: lead.location },
    });
  } catch (error) {
    // Lost a race for the slot: the enquiry stays on file and the team was alerted.
    if (error.code === 'ER_DUP_ENTRY') {
      throw new HttpError(409, `That time has just been booked. We saved your details (${lead.ref}); please choose another time.`);
    }
    throw error;
  }
  res.status(201).json({ ref: lead.ref, when: formatEAT(slot) });
});

async function estimatorRates() {
  const rates = await getSetting('estimator');
  // Unapproved sample rates are never shown to the public in production.
  if (!rates?.enabled || (config.production && !rates.approved)) return null;
  return rates;
}

router.get('/estimator', async (req, res) => {
  const rates = await estimatorRates();
  res.json(rates
    ? {
      available: true, approved: Boolean(rates.approved),
      types: Object.keys(rates.typeFactor), finishes: Object.keys(rates.perSquareMetre),
    }
    : { available: false });
});

router.post('/estimate', limiter(30, 10), async (req, res) => {
  const rates = await estimatorRates();
  if (!rates) throw new HttpError(404, 'The estimator is not available yet. Request a quote instead.');
  const result = estimate(req.body, rates);
  if (!result) throw new HttpError(400, 'Enter a floor area between 20 and 5,000 m² and choose both options');
  res.json({ ...result, approved: Boolean(rates.approved) });
});

router.post('/estimate/enquiry', formLimit, async (req, res) => {
  if (!(await human(req))) return res.json({ ref: 'PV-RECEIVED' });
  const contact = contactFields(req.body);
  const rates = await estimatorRates();
  const result = rates && estimate(req.body, rates);
  if (!result) throw new HttpError(400, 'Calculate an estimate first');
  const details = { area: Number(req.body.area), type: clip(req.body.type, 60), finish: clip(req.body.finish, 60), ...result };
  const lead = await createLead(req, 'estimate', { ...contact, details });
  res.status(201).json({ ref: lead.ref });
});

router.post('/profile-request', formLimit, async (req, res) => {
  const file = await getSetting('companyProfile');
  if (!file) throw new HttpError(404, 'The company profile is not available yet. Please contact us.');
  if (!(await human(req))) return res.json({ ref: 'PV-RECEIVED' });
  const contact = contactFields(req.body, { needPhone: false });
  const lead = await createLead(req, 'profile', contact);
  const signed = jwt.sign({}, config.jwtSecret, { audience: 'profile', expiresIn: '30m' });
  res.status(201).json({ ref: lead.ref, download: `/api/profile-download?t=${signed}` });
});

router.get('/profile-download', async (req, res) => {
  try {
    jwt.verify(String(req.query.t || ''), config.jwtSecret, { audience: 'profile' });
  } catch {
    throw new HttpError(403, 'This download link has expired');
  }
  const file = await getSetting('companyProfile');
  if (!file) throw new HttpError(404, 'Not found');
  res.download(path.join(config.privateDir, path.basename(file)), 'Pawil-Ventures-Company-Profile.pdf');
});

router.post('/newsletter', formLimit, async (req, res) => {
  const done = { message: 'Check your inbox and confirm your subscription.' };
  if (!(await human(req))) return res.json(done);
  const email = clip(req.body.email, 190).toLowerCase();
  if (!isEmail(email)) throw new HttpError(400, 'Enter a valid email address');
  let row = await one('SELECT * FROM subscribers WHERE email = ?', [email]);
  if (row?.status === 'confirmed') return res.json(done); // do not reveal who is subscribed
  if (!row) {
    const confirmToken = token(24);
    await insert('subscribers', { email, token: confirmToken, page: clip(req.body.page, 300) });
    row = { token: confirmToken };
    await alert('subscriber_new', { title: `Newsletter sign-up: ${email}`, body: 'Waiting for them to confirm by email.', link: '/admin/subscribers', meta: { Email: email, Page: clip(req.body.page, 300) } });
  } else {
    await update('subscribers', row.id, { status: 'pending' });
  }
  await notify({
    channel: 'email', recipient: email, subject: 'Confirm your Pawil Ventures newsletter subscription',
    body: `Confirm your subscription:\n${config.siteUrl}/newsletter/confirm?token=${row.token}\n\nIf you did not ask for this, ignore this email.`,
  });
  res.status(201).json(done);
});

// POST, not GET: email link scanners must not confirm subscriptions by themselves.
router.post('/newsletter/:action', limiter(20, 10), async (req, res) => {
  const { action } = req.params;
  if (!['confirm', 'unsubscribe'].includes(action)) throw new HttpError(404, 'Not found');
  const given = clip(req.body.token, 48);
  const row = await one('SELECT * FROM subscribers WHERE token = ?', [given]);
  if (action === 'unsubscribe') {
    // Links in campaign emails carry the contact token; the sign-up confirmation carries the subscriber token.
    const contact = await one('SELECT id, email FROM contacts WHERE token = ?', [given])
      || (row && await one('SELECT id, email FROM contacts WHERE email = ?', [row.email]));
    if (!row && !contact) throw new HttpError(400, 'This link is not valid');
    if (row) await update('subscribers', row.id, { status: 'unsubscribed' });
    if (contact) await unsubscribeContact(contact.id, 'Unsubscribed from an email');
    else if (row) await query("UPDATE contacts SET email_status = 'unsubscribed' WHERE email = ?", [row.email]);
    return res.json({ message: 'You have been unsubscribed.' });
  }
  if (!row) throw new HttpError(400, 'This link is not valid');
  await update('subscribers', row.id, { status: 'confirmed', confirmed_at: sqlDate() });
  // Double opt-in is the consent: this is the only place a newsletter address becomes "subscribed".
  const found = await upsertContact({ email: row.email, source: 'Newsletter', tags: ['newsletter'], emailStatus: 'subscribed', listIds: [await defaultList()] });
  if (found && found.contact.email_status !== 'subscribed') {
    await query("UPDATE contacts SET email_status = 'subscribed' WHERE id = ?", [found.contact.id]);
    await logActivity(found.contact.id, 'subscribed', 'Re-subscribed by confirming the sign-up email');
    await fireTrigger('subscribed', found.contact.id, {});
  } else if (found) await logActivity(found.contact.id, 'subscribed', 'Confirmed newsletter subscription');
  res.json({ message: 'Your subscription is confirmed. Thank you.' });
});

// Cookie banner: each answer is kept as proof of consent and updates the visitor's profile (services/visitors.js).
router.post('/consent', trackLimit, async (req, res) => {
  const action = await recordConsent(req, { ...req.body, visitorId: req.body.visitorId || token(16) }, tracking(req.body));
  res.status(201).json({ ok: true, action });
});

// The banner was shown, or "Choose categories" opened. Counted per day, nothing about the visitor is kept.
router.post('/consent/seen', trackLimit, async (req, res) => {
  await countDaily(req.body.what === 'settings' ? 'settings_opened' : 'shown');
  res.status(204).end();
});

// A page view from a visitor who allowed analytics (checked again here).
router.post('/visit', trackLimit, async (req, res) => {
  await recordPageview(req.body, tracking(req.body));
  res.status(204).end();
});

router.post('/track', trackLimit, async (req, res) => {
  const type = clip(req.body.type, 40);
  if (['call_click', 'whatsapp_click', 'email_click'].includes(type)) {
    await insert('events', { type, ...tracking(req.body) });
  } else if (type === 'ai_referral') {
    const engine = aiEngineFromReferrer(req.body.referrer);
    if (engine) await insert('ai_referrals', { engine, page: clip(req.body.page, 300) });
  }
  res.status(204).end();
});

/** Called server-to-server by the Nuxt app when an AI crawler requests a page. */
router.post('/internal/crawler', async (req, res) => {
  if (req.get('x-internal-secret') !== config.internalSecret) throw new HttpError(403, 'Forbidden');
  const bot = AI_BOTS.find((b) => b === req.body.bot);
  if (bot) await insert('ai_crawler_hits', { bot, path: clip(req.body.path, 300) });
  res.status(204).end();
});

export default router;

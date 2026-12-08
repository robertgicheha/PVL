// COOKIE CONSENT AND AUDIENCE. Every answer to the cookie banner is kept as proof of consent (consent_log) and
// updates the visitor's profile (visitors). Pages viewed are recorded only while that visitor allows analytics.
// When the same browser sends a form, the visitor is linked to the CRM contact, so the team can see how a client
// found the website. Marketing use of this data needs the visitor's marketing consent: see audienceRows().
import { config } from '../config.js';
import { insert, one, query, update } from '../db.js';
import { clip, sha256, sqlDate } from '../lib/util.js';

const VISIT_GAP = 30 * 60 * 1000; // a new visit after 30 minutes without a page view
const DAILY = ['shown', 'accept_all', 'reject_all', 'custom', 'withdraw', 'settings_opened'];

const cleanId = (value) => (/^[\w-]{8,64}$/.test(String(value || '')) ? String(value) : '');
const today = () => new Date().toISOString().slice(0, 10);

export async function countDaily(field) {
  if (!DAILY.includes(field)) return;
  await query(`INSERT INTO consent_daily (day, ${field}) VALUES (?, 1) ON DUPLICATE KEY UPDATE ${field} = ${field} + 1`, [today()]);
}

/** What a page is about, for interest segments: /services/waterproofing -> service:waterproofing. */
export function interestOf(path) {
  const parts = String(path || '').split('?')[0].split('/').filter(Boolean);
  if (['services', 'industries', 'locations'].includes(parts[0]) && parts[1]) return `${parts[0].replace(/s$/, '').replace(/ie$/, 'y')}:${parts[1]}`;
  if (parts[0] === 'blog') return 'blog';
  if (['cost-estimator', 'get-a-quote', 'book-a-visit', 'downloads', 'projects'].includes(parts[0])) return parts[0];
  return null;
}

/** An answer to the cookie banner: a new consent record and the visitor's current choice. */
export async function recordConsent(req, body, tracking) {
  const visitorId = cleanId(body.visitorId);
  if (!visitorId) return null;
  const choice = { analytics: body.analytics ? 1 : 0, marketing: body.marketing ? 1 : 0, functional: body.functional ? 1 : 0 };
  const before = await one('SELECT analytics, marketing, functional FROM visitors WHERE visitor_id = ?', [visitorId]);
  const on = Object.values(choice).filter(Boolean).length;
  let action = on === 3 ? 'accept_all' : on === 0 ? 'reject_all' : 'custom';
  if (before && ['analytics', 'marketing', 'functional'].some((k) => before[k] && !choice[k])) action = 'withdraw';
  const now = sqlDate();
  await insert('consent_log', {
    visitor_id: visitorId, ...choice, action,
    policy_version: clip(body.version, 20) || '1',
    ip_hash: sha256(`${req.ip}|${config.internalSecret}`),
    user_agent: clip(req.get('user-agent'), 300),
    page: tracking.page, source: tracking.source, device: tracking.device,
  });
  if (before) {
    await query('UPDATE visitors SET analytics = ?, marketing = ?, functional = ?, consent_action = ?, consent_at = ?, policy_version = ?, last_seen = ? WHERE visitor_id = ?',
      [choice.analytics, choice.marketing, choice.functional, action, now, clip(body.version, 20) || '1', now, visitorId]);
  } else {
    await insert('visitors', {
      visitor_id: visitorId, ...choice, consent_action: action, consent_at: now, policy_version: clip(body.version, 20) || '1',
      first_seen: now, last_seen: now, first_source: tracking.source, first_utm: tracking.utm, landing_page: tracking.page,
      last_source: tracking.source, device: tracking.device,
    });
  }
  await countDaily(action);
  return action;
}

/** A page view. Ignored unless this visitor has analytics consent on file. */
export async function recordPageview(body, tracking) {
  const visitorId = cleanId(body.visitorId);
  if (!visitorId) return false;
  const visitor = await one('SELECT analytics, last_seen, interests FROM visitors WHERE visitor_id = ?', [visitorId]);
  if (!visitor?.analytics) return false;
  const path = clip(body.path || tracking.page, 300) || '/';
  const now = new Date();
  await insert('visitor_pageviews', { visitor_id: visitorId, path, title: clip(body.title, 190) || null, source: tracking.source });
  const interests = typeof visitor.interests === 'string' ? JSON.parse(visitor.interests || '{}') : (visitor.interests || {});
  const topic = interestOf(path);
  if (topic) interests[topic] = (interests[topic] || 0) + 1;
  const newVisit = now - new Date(visitor.last_seen) > VISIT_GAP;
  await query(`UPDATE visitors SET pageviews = pageviews + 1, visits = visits + ?, last_seen = ?, interests = ?${newVisit ? ', last_source = ?' : ''}${tracking.device !== 'unknown' ? ', device = ?' : ''} WHERE visitor_id = ?`,
    [newVisit ? 1 : 0, sqlDate(now), JSON.stringify(interests), ...(newVisit ? [tracking.source] : []), ...(tracking.device !== 'unknown' ? [tracking.device] : []), visitorId]);
  return true;
}

/** A form was sent from this browser: link the visitor to the CRM contact. Works whatever the cookie choice, as the
 *  link is part of the record of the enquiry; browsing history exists only for visitors who allowed analytics. */
export async function linkVisitor(visitorId, contactId) {
  const id = cleanId(visitorId);
  if (!id || !contactId) return;
  const found = await one('SELECT visitor_id FROM visitors WHERE visitor_id = ?', [id]);
  if (found) await query('UPDATE visitors SET contact_id = ?, forms = forms + 1, last_seen = ? WHERE visitor_id = ?', [contactId, sqlDate(), id]);
}

/** Visitors for the dashboard list and the marketing export. */
export function visitorFilter(input = {}) {
  const where = ['1 = 1'];
  const params = [];
  if (input.consent === 'marketing') where.push('v.marketing = 1');
  else if (input.consent === 'analytics') where.push('v.analytics = 1');
  else if (input.consent === 'all') where.push("v.consent_action = 'accept_all'");
  else if (input.consent === 'none') where.push("v.consent_action = 'reject_all'");
  else if (input.consent === 'withdrawn') where.push("v.consent_action = 'withdraw'");
  if (input.linked === 'yes') where.push('v.contact_id IS NOT NULL');
  else if (input.linked === 'no') where.push('v.contact_id IS NULL');
  if (input.source) { where.push('(v.first_source = ? OR v.last_source = ?)'); params.push(clip(input.source, 190), clip(input.source, 190)); }
  if (input.interest) { where.push('v.interests LIKE ?'); params.push(`%"${clip(input.interest, 80).replace(/[%_"]/g, '')}"%`); }
  if (input.q) {
    const like = `%${clip(input.q, 100).replace(/[%_]/g, '')}%`;
    where.push('(c.name LIKE ? OR c.email LIKE ? OR c.phone LIKE ? OR v.visitor_id LIKE ?)');
    params.push(like, like, like, like);
  }
  return { where: where.join(' AND '), params };
}

/** People who allowed marketing, with their interests and, where linked, their contact details and whether they
 *  also agreed to marketing email or WhatsApp (cookie consent alone is not consent to be emailed). */
export async function audienceRows(input = {}) {
  const { where, params } = visitorFilter({ ...input, consent: 'marketing' });
  return query(`SELECT v.visitor_id, v.first_seen, v.last_seen, v.visits, v.pageviews, v.forms, v.first_source, v.last_source, v.device,
      v.interests, c.name, c.email, c.phone, c.email_status, c.wa_opt_in
    FROM visitors v LEFT JOIN contacts c ON c.id = v.contact_id WHERE ${where} ORDER BY v.last_seen DESC LIMIT 5000`, params);
}

/** Keeps browsing history for 13 months and drops visitors with no contact who have not been back in that time.
 *  Consent records are kept for 3 years as proof of what each visitor agreed to. */
export async function pruneVisitors() {
  const year = sqlDate(new Date(Date.now() - 396 * 86400000));
  await query('DELETE FROM visitor_pageviews WHERE created_at < ?', [year]);
  await query('DELETE FROM visitors WHERE contact_id IS NULL AND last_seen < ?', [year]);
  await query('DELETE FROM consent_log WHERE created_at < ?', [sqlDate(new Date(Date.now() - 3 * 365 * 86400000))]);
}


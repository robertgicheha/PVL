// The single list of people. Enquiries, bookings, newsletter sign-ups, chats and WhatsApp messages
// all land here, matched by email or phone so nobody is stored twice.
import { insert, one, query, update } from '../db.js';
import { clip, isEmail, normalisePhone, sqlDate, token } from '../lib/util.js';

export const hooks = { trigger: null }; // set by automations.js, avoids a circular import

const fire = (type, contactId, data) => hooks.trigger?.(type, contactId, data)?.catch?.((e) => console.error('automation', e.message));

export const cleanTag = (tag) => clip(tag, 40).toLowerCase().replace(/[^a-z0-9 _-]/g, '').trim();

export async function logActivity(contactId, type, text) {
  if (!contactId) return;
  await insert('contact_activity', { contact_id: contactId, type, text: clip(text, 500) });
  await query('UPDATE contacts SET last_activity_at = UTC_TIMESTAMP() WHERE id = ?', [contactId]);
}

export const defaultList = async (name = 'Newsletter') => {
  await query('INSERT IGNORE INTO lists (name, description) VALUES (?, ?)', [name, name === 'Newsletter' ? 'People who subscribed on the website' : null]);
  return (await one('SELECT id FROM lists WHERE name = ?', [name])).id;
};

export async function addToList(contactId, listId) {
  const result = await query('INSERT IGNORE INTO contact_lists (contact_id, list_id) VALUES (?, ?)', [contactId, listId]);
  if (result.affectedRows) {
    const list = await one('SELECT name FROM lists WHERE id = ?', [listId]);
    await logActivity(contactId, 'list', `Added to list "${list?.name}"`);
    fire('list_joined', contactId, { listId });
  }
}

export async function addTags(contactId, tags) {
  const contact = await one('SELECT tags FROM contacts WHERE id = ?', [contactId]);
  if (!contact) return [];
  const current = contact.tags || [];
  const added = [...new Set(tags.map(cleanTag).filter(Boolean))].filter((t) => !current.includes(t));
  if (!added.length) return current;
  const next = [...current, ...added];
  await update('contacts', contactId, { tags: JSON.stringify(next) });
  for (const tag of added) {
    await logActivity(contactId, 'tag', `Tag added: ${tag}`);
    fire('tag_added', contactId, { tag });
  }
  return next;
}

export async function removeTags(contactId, tags) {
  const contact = await one('SELECT tags FROM contacts WHERE id = ?', [contactId]);
  const gone = tags.map(cleanTag);
  const next = (contact?.tags || []).filter((t) => !gone.includes(t));
  await update('contacts', contactId, { tags: JSON.stringify(next) });
  return next;
}

/**
 * Finds or creates a contact. Existing details are never overwritten, only filled in.
 * `emailStatus: 'subscribed'` must only be passed when the person gave marketing consent;
 * an unsubscribed or bounced address is never switched back on by this function.
 */
export async function upsertContact({ name, email, phone, company, source, tags = [], emailStatus, waOptIn, listIds = [] }) {
  const mail = email && isEmail(String(email).toLowerCase()) ? String(email).trim().toLowerCase().slice(0, 190) : null;
  const tel = phone ? normalisePhone(phone) : null;
  if (!mail && !tel) return null;

  let contact = (mail && await one('SELECT * FROM contacts WHERE email = ?', [mail]))
    || (tel && await one('SELECT * FROM contacts WHERE phone = ?', [tel])) || null;
  let created = false;

  if (!contact) {
    const id = await insert('contacts', {
      name: clip(name, 190) || null, email: mail, phone: tel, company: clip(company, 190) || null,
      source: clip(source, 190) || null, token: token(16), tags: JSON.stringify([]),
      email_status: emailStatus === 'subscribed' && mail ? 'subscribed' : 'none',
      wa_opt_in: waOptIn ? 1 : 0, last_activity_at: sqlDate(),
    });
    contact = await one('SELECT * FROM contacts WHERE id = ?', [id]);
    created = true;
    await logActivity(id, 'created', `Added from ${contact.source || 'the website'}`);
  } else {
    const patch = {};
    if (!contact.name && name) patch.name = clip(name, 190);
    if (!contact.company && company) patch.company = clip(company, 190);
    if (!contact.email && mail && !(await one('SELECT id FROM contacts WHERE email = ?', [mail]))) patch.email = mail;
    if (!contact.phone && tel && !(await one('SELECT id FROM contacts WHERE phone = ?', [tel]))) patch.phone = tel;
    if (emailStatus === 'subscribed' && contact.email_status === 'none' && (contact.email || patch.email)) patch.email_status = 'subscribed';
    if (waOptIn && !contact.wa_opt_in) patch.wa_opt_in = 1;
    if (Object.keys(patch).length) {
      await update('contacts', contact.id, patch);
      contact = { ...contact, ...patch };
    }
  }
  if (tags.length) await addTags(contact.id, tags);
  for (const listId of listIds) await addToList(contact.id, listId);
  if (created) fire('contact_created', contact.id, {});
  if (emailStatus === 'subscribed' && contact.email_status === 'subscribed') fire('subscribed', contact.id, {});
  return { contact, created };
}

export async function unsubscribeContact(contactId, reason = 'Unsubscribed') {
  await update('contacts', contactId, { email_status: 'unsubscribed' });
  await query("UPDATE subscribers SET status = 'unsubscribed' WHERE email = (SELECT email FROM contacts WHERE id = ?)", [contactId]);
  await logActivity(contactId, 'unsubscribed', reason);
}

/** SQL filter for an audience: { lists: [ids], tags: [names], all: boolean } for one channel. */
export function audienceWhere(audience = {}, channel = 'email') {
  const where = channel === 'email'
    ? ["c.email IS NOT NULL", "c.email_status = 'subscribed'"]
    : ['c.phone IS NOT NULL', 'c.wa_opt_in = 1'];
  const params = [];
  const lists = (audience.lists || []).map(Number).filter(Boolean);
  const tags = (audience.tags || []).map(cleanTag).filter(Boolean);
  const match = [];
  if (lists.length) { match.push(`c.id IN (SELECT contact_id FROM contact_lists WHERE list_id IN (${lists.map(() => '?').join(',')}))`); params.push(...lists); }
  if (tags.length) { match.push(`(${tags.map(() => 'JSON_CONTAINS(c.tags, JSON_QUOTE(?))').join(' OR ')})`); params.push(...tags); }
  if (match.length) where.push(`(${match.join(' OR ')})`);
  else if (!audience.all) where.push('1 = 0'); // an empty audience never means "everyone"
  return { where: where.join(' AND '), params };
}

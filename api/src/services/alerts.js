// Dashboard notifications: the bell in the dashboard header, the toasts, and Dashboard › Notifications.
// Call `alert(type, details)` wherever something happens. It never throws: a notification that cannot be saved
// must not stop a sign-in, a save or a scheduled job.
import { insert, query } from '../db.js';

// Who is told about each kind of event. Admins are told about everything.
const GROUPS = {
  security: ['admin'],
  users: ['admin'],
  system: ['admin'],
  content: ['admin', 'editor'],
  blog: ['admin', 'editor'],
  crm: ['admin', 'sales', 'editor'],
};

// type → [group, icon, label]. The label names the kind of event in the dashboard filters.
export const ALERT_TYPES = {
  login: ['security', 'user', 'Sign-in'],
  login_failed: ['security', 'shield', 'Failed sign-in'],
  account_locked: ['security', 'shield', 'Account locked'],
  password_changed: ['security', 'shield', 'Password changed'],
  password_reset: ['security', 'shield', 'Password reset'],
  recovery_codes: ['security', 'shield', 'Recovery codes'],
  account_setup: ['users', 'users', 'Account set up'],
  user_invited: ['users', 'users', 'User invited'],
  user_changed: ['users', 'users', 'User changed'],
  user_deleted: ['users', 'users', 'User removed'],
  content_created: ['content', 'file', 'Content added'],
  content_updated: ['content', 'pencil', 'Content updated'],
  content_deleted: ['content', 'file', 'Content deleted'],
  post_published: ['blog', 'file', 'Blog post published'],
  blog_schedule: ['blog', 'calendar', 'Blog schedule changed'],
  blog_scheduled: ['blog', 'calendar', 'Blog posts scheduled'],
  blog_sent: ['blog', 'megaphone', 'Blog post sent out'],
  blog_failed: ['blog', 'bell', 'Blog post failed'],
  comment_new: ['blog', 'message', 'New blog comment'],
  lead_new: ['crm', 'inbox', 'New enquiry'],
  booking_new: ['crm', 'calendar', 'New booking'],
  subscriber_new: ['crm', 'mail', 'Newsletter sign-up'],
  settings_changed: ['system', 'cog', 'Settings changed'],
  system: ['system', 'cog', 'System'],
};

/**
 * @param {string} type  a key of ALERT_TYPES
 * @param {{ title: string, body?: string, link?: string, meta?: object, actor?: {id?: number, name?: string, email?: string}|null,
 *           req?: import('express').Request, includeActor?: boolean, only?: number[] }} details
 *   includeActor: also tell the person who did it (sign-ins and password changes: "was this you?").
 *   only: tell these user ids (and the admins) instead of everyone in the group.
 */
export async function alert(type, { title, body = '', link = '', meta = null, actor = null, req = null, includeActor = false, only = null, to = null } = {}) {
  try {
    const [group] = ALERT_TYPES[type] || ALERT_TYPES.system;
    const roles = GROUPS[group] || ['admin'];
    const actorId = actor?.id || null;
    let ids;
    if (to) ids = to.filter(Boolean); // exactly these people (for example "you signed in")
    else {
      const people = await query(
        `SELECT id, role FROM users WHERE active = 1 AND setup_pending = 0 AND role IN (${roles.map(() => '?').join(',')})`, roles);
      ids = people
        .filter((p) => !only || p.role === 'admin' || only.includes(p.id))
        .filter((p) => includeActor || p.id !== actorId)
        .map((p) => p.id);
      if (includeActor && actorId && !ids.includes(actorId)) ids.push(actorId);
    }
    const row = {
      type, title: String(title).slice(0, 250), body: body ? String(body).slice(0, 4000) : null, link: link ? String(link).slice(0, 300) : null,
      meta: meta ? JSON.stringify(meta).slice(0, 8000) : null,
      actor: actor ? String(actor.name || actor.email || '').slice(0, 160) || null : null,
      ip: req?.ip ? String(req.ip).slice(0, 64) : null,
    };
    for (const id of ids) await insert('admin_alerts', { ...row, user_id: id });
  } catch (e) {
    console.warn('notification not saved:', e.message);
  }
}

/** A short description of the browser, from the user agent, for sign-in notifications. */
export function deviceName(userAgent = '') {
  const ua = String(userAgent);
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'a browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${browser} on ${os}` : browser;
}

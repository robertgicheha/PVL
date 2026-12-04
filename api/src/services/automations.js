// Trigger -> steps. A person enters an automation once; the scheduler moves them through the steps,
// pausing on "wait" steps. Marketing messages respect consent: email only to subscribed contacts and
// WhatsApp only to contacts with consent, unless the step is marked transactional (a reply to their own enquiry).
import { one, query, update } from '../db.js';
import { clip, sqlDate } from '../lib/util.js';
import { sendEmailTo, mergeTags } from './campaigns.js';
import { addTags, addToList, hooks, logActivity, removeTags } from './crm.js';
import { recordOutbound } from './conversations.js';
import { NotConfigured } from './mailer.js';
import { alertTeam } from './notify.js';
import { sendWhatsAppTemplate, sendWhatsAppText } from './whatsapp.js';

export const TRIGGERS = {
  contact_created: 'A new contact is added',
  subscribed: 'Someone subscribes to the newsletter',
  lead_created: 'An enquiry or quote request arrives',
  booking_created: 'A site visit or consultation is booked',
  tag_added: 'A tag is added (set the tag name)',
  list_joined: 'Someone joins a list (set the list ID)',
};
export const STEP_TYPES = ['wait', 'send_email', 'send_whatsapp', 'add_tag', 'remove_tag', 'add_to_list', 'notify_team'];

/** Validates and trims steps from the dashboard so nothing unexpected is stored. */
export function cleanSteps(input) {
  return (Array.isArray(input) ? input : []).slice(0, 30).map((s) => {
    const type = STEP_TYPES.includes(s?.type) ? s.type : null;
    if (!type) return null;
    return {
      type, minutes: Math.min(60 * 24 * 90, Math.max(0, Number(s.minutes) || 0)),
      subject: clip(s.subject, 250), body: clip(s.body, 20000), cta_label: clip(s.cta_label, 60), cta_url: clip(s.cta_url, 300),
      text: clip(s.text, 4000), template: clip(s.template, 120), language: clip(s.language, 10) || 'en',
      tag: clip(s.tag, 40), listId: Number(s.listId) || null, transactional: Boolean(s.transactional),
    };
  }).filter(Boolean);
}

async function runStep(step, contact) {
  const log = (text) => `${step.type}: ${text}`;
  switch (step.type) {
    case 'send_email': {
      if (!contact.email) return log('skipped, no email address');
      if (contact.email_status !== 'subscribed' && !(step.transactional && contact.email_status === 'none')) return log('skipped, not subscribed');
      await sendEmailTo({ subject: step.subject, body: step.body, cta_label: step.cta_label, cta_url: step.cta_url }, contact);
      await logActivity(contact.id, 'email_sent', `Automation email: ${step.subject}`);
      return log('sent');
    }
    case 'send_whatsapp': {
      if (!contact.phone) return log('skipped, no phone number');
      if (!contact.wa_opt_in && !step.transactional) return log('skipped, no WhatsApp consent');
      const body = mergeTags(step.text, contact);
      const waId = step.template
        ? await sendWhatsAppTemplate(contact.phone, step.template, step.language, body.split('\n').filter(Boolean))
        : await sendWhatsAppText(contact.phone, body);
      await recordOutbound({ phone: contact.phone, contactId: contact.id, name: contact.name, body, waId });
      return log('sent');
    }
    case 'add_tag': await addTags(contact.id, [step.tag]); return log(step.tag);
    case 'remove_tag': await removeTags(contact.id, [step.tag]); return log(step.tag);
    case 'add_to_list': if (step.listId) await addToList(contact.id, step.listId); return log(`list ${step.listId}`);
    case 'notify_team': await alertTeam(`Automation: ${contact.name || contact.email || contact.phone}`, mergeTags(step.text, contact)); return log('team alerted');
    default: return log('unknown');
  }
}

async function process(run) {
  const automation = await one('SELECT * FROM automations WHERE id = ?', [run.automation_id]);
  const contact = await one('SELECT * FROM contacts WHERE id = ?', [run.contact_id]);
  const steps = automation?.steps || [];
  const notes = [];
  let index = run.step_index;
  let status = 'active';
  let next = new Date();
  if (!automation || automation.status !== 'active' || !contact) status = 'cancelled';
  while (status === 'active') {
    const step = steps[index];
    if (!step) { status = 'done'; break; }
    index += 1;
    if (step.type === 'wait') { next = new Date(Date.now() + step.minutes * 60000); break; }
    try {
      notes.push(await runStep(step, contact));
    } catch (error) {
      notes.push(`${step.type}: ERROR ${error.message}`.slice(0, 300));
      if (error instanceof NotConfigured) { status = 'failed'; }
    }
  }
  const finished = status !== 'active' || index >= steps.length;
  await update('automation_runs', run.id, {
    step_index: index, status: finished && status === 'active' ? 'done' : status, next_run_at: sqlDate(next),
    log: `${run.log ? `${run.log}\n` : ''}${notes.join('\n')}`.slice(-4000),
  });
}

/** Called every minute. */
export async function runAutomations() {
  const due = await query("SELECT * FROM automation_runs WHERE status = 'active' AND next_run_at <= UTC_TIMESTAMP() ORDER BY id LIMIT 50");
  for (const run of due) {
    // Claim the run so two ticks never process it twice.
    const claim = await query("UPDATE automation_runs SET next_run_at = UTC_TIMESTAMP() + INTERVAL 5 MINUTE WHERE id = ? AND status = 'active' AND next_run_at <= UTC_TIMESTAMP()", [run.id]);
    if (!claim.affectedRows) continue;
    try { await process(run); } catch (error) { console.error('automation', error.message); }
  }
}

/** Starts every active automation whose trigger matches. */
async function trigger(type, contactId, data = {}) {
  const value = data.tag ?? (data.listId != null ? String(data.listId) : '');
  const matches = await query("SELECT id, trigger_value FROM automations WHERE status = 'active' AND trigger_type = ?", [type]);
  let started = false;
  for (const a of matches) {
    if (a.trigger_value && a.trigger_value.toLowerCase() !== String(value).toLowerCase()) continue;
    const result = await query('INSERT IGNORE INTO automation_runs (automation_id, contact_id, next_run_at) VALUES (?, ?, UTC_TIMESTAMP())', [a.id, contactId]);
    started ||= Boolean(result.affectedRows);
  }
  if (started) setImmediate(() => runAutomations().catch(() => {}));
}

hooks.trigger = trigger;
export { trigger as fireTrigger };

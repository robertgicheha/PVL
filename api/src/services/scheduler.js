// Minute-by-minute automation: retries, reminders, review requests, backups.
// Scheduled blog publishing needs no job: public queries filter on publish_at.
import { config } from '../config.js';
import { getSetting, one, query, setSetting } from '../db.js';
import { formatEAT } from '../lib/util.js';
import { runBackup } from './backup.js';
import { refreshAnalytics } from './integrations.js';
import { refreshMetrics, snapshotClarityDay } from './metrics.js';
import { runAutomations } from './automations.js';
import { runBlogPoster } from './blog.js';
import { runCampaigns } from './campaigns.js';
import { recordUptime, sendMonthlyReport } from './report.js';
import { alertTeam, notify, retryQueued } from './notify.js';
import { pruneVisitors } from './visitors.js';

async function bookingReminders() {
  const due = await query(`
    SELECT b.id, b.slot, b.kind, l.name, l.phone, l.email, l.id AS lead_id
    FROM bookings b JOIN leads l ON l.id = b.lead_id
    WHERE b.status = 'confirmed' AND b.reminder_sent_at IS NULL
      AND b.slot BETWEEN UTC_TIMESTAMP() AND UTC_TIMESTAMP() + INTERVAL 24 HOUR`);
  for (const b of due) {
    await query('UPDATE bookings SET reminder_sent_at = UTC_TIMESTAMP() WHERE id = ?', [b.id]);
    const text = `Hello ${b.name}, a reminder of your Pawil Ventures ${b.kind.replace('_', ' ')} on ${formatEAT(b.slot)} (EAT).`;
    await notify({ channel: 'whatsapp', recipient: b.phone, body: text, template: 'reminder', leadId: b.lead_id });
    if (b.email) await notify({ channel: 'email', recipient: b.email, subject: 'Your Pawil Ventures appointment', body: text, leadId: b.lead_id });
  }
}

async function followUps() {
  const due = await query(`SELECT * FROM leads WHERE follow_up_at <= UTC_TIMESTAMP()
    AND follow_up_notified = 0 AND stage NOT IN ('won','lost')`);
  for (const lead of due) {
    await query('UPDATE leads SET follow_up_notified = 1 WHERE id = ?', [lead.id]);
    await alertTeam(`Follow up: ${lead.name} (${lead.ref})`,
      `Stage: ${lead.stage}\nPhone: ${lead.phone || '-'}\n${config.siteUrl}/admin/leads?id=${lead.id}`, lead.id);
  }
}

/** One review request per completed project that has the client's phone number. */
async function reviewRequests() {
  const site = await getSetting('site', {});
  if (!site.googleReviewUrl) return;
  const due = await query(`SELECT id, title, client_name, client_phone FROM projects
    WHERE project_status = 'completed' AND client_phone <> '' AND review_requested_at IS NULL`);
  for (const project of due) {
    await query('UPDATE projects SET review_requested_at = UTC_TIMESTAMP() WHERE id = ?', [project.id]);
    await notify({
      channel: 'whatsapp',
      recipient: project.client_phone,
      template: 'review',
      body: `Hello ${project.client_name || ''}, thank you for choosing Pawil Ventures. Would you share your experience in a Google review? ${site.googleReviewUrl}`,
    });
  }
}

/** Runs once per Nairobi calendar day at or after the given hour, even if the server was down at that hour. */
async function daily(key, hour, job) {
  const eat = new Date(Date.now() + 3 * 3600000);
  const day = eat.toISOString().slice(0, 10);
  if (eat.getUTCHours() < hour || (await getSetting(`job:${key}`)) === day) return;
  await setSetting(`job:${key}`, day);
  await job();
}

async function housekeeping() {
  await query('DELETE FROM sessions WHERE expires_at < UTC_TIMESTAMP()');
  await query('DELETE FROM access_logs WHERE created_at < UTC_TIMESTAMP() - INTERVAL 180 DAY');
}

export const jobStatus = {};
const track = async (name, job) => {
  const started = Date.now();
  try {
    await job();
    jobStatus[name] = { lastRun: new Date().toISOString(), ms: Date.now() - started, error: null };
  } catch (error) {
    jobStatus[name] = { lastRun: new Date().toISOString(), ms: Date.now() - started, error: error.message };
    console.error('scheduler', name, error.message);
  }
};

export async function runHousekeeping() {
  await housekeeping();
  await query("DELETE FROM notifications WHERE status IN ('sent','skipped') AND created_at < UTC_TIMESTAMP() - INTERVAL 90 DAY");
  await query('DELETE FROM admin_alerts WHERE read_at IS NOT NULL AND created_at < UTC_TIMESTAMP() - INTERVAL 180 DAY'); // read dashboard notifications
  await pruneVisitors(); // cookie audience: 13 months of browsing, 3 years of consent records
  await query('DELETE FROM events WHERE created_at < UTC_TIMESTAMP() - INTERVAL 400 DAY');
  await query('DELETE FROM uptime_checks WHERE at < UTC_TIMESTAMP() - INTERVAL 400 DAY');
  await query('DELETE FROM page_views WHERE at < UTC_TIMESTAMP() - INTERVAL 400 DAY');
}

let running = false;
let lastUptime = 0;
async function tick() {
  if (running) return;
  running = true;
  const jobs = [
    ['notifications', retryQueued], ['reminders', bookingReminders], ['follow-ups', followUps],
    ['campaigns', runCampaigns], ['automations', runAutomations],
    ['nightly backup', () => daily('backup', 2, async () => {
      try { await runBackup(); } catch (error) { await alertTeam('Nightly backup FAILED', error.message); }
    })],
    ['analytics refresh', () => daily('analytics', 5, refreshAnalytics)],
    ['website metrics refresh', () => daily('metrics', 6, refreshMetrics)],
    ['clarity day snapshot', () => daily('clarity-day', 1, snapshotClarityDay)],
    ['review requests', () => daily('reviews', 10, reviewRequests)],
    ['housekeeping', () => daily('housekeeping', 3, runHousekeeping)],
    ['uptime check', () => (Date.now() - lastUptime >= 270000 ? ((lastUptime = Date.now()), recordUptime()) : null)],
    ['monthly report', () => daily('monthly-report-check', 8, sendMonthlyReport)],
  ];
  for (const [name, job] of jobs) await track(name, job);
  running = false;
}

// The blog poster can wait on an AI service for a couple of minutes, so it runs on its own loop.
let blogRunning = false;
async function blogTick() {
  if (blogRunning) return;
  blogRunning = true;
  await track('blog poster', runBlogPoster);
  blogRunning = false;
}

export function startScheduler() {
  const every = Number(config.env.SCHEDULER_MS) || 60000;
  one('SELECT 1').then(() => { tick(); blogTick(); }).catch(() => {});
  setInterval(blogTick, every);
  return setInterval(tick, every);
}

// The short monthly report the SLA promises: uptime, visitors, enquiries received, issues and recommendations.
import { config } from '../config.js';
import { getSetting, insert, one, query } from '../db.js';
import { sqlDate } from '../lib/util.js';
import { alertTeam } from './notify.js';
import { getGroup } from './runtime.js';

/** One heartbeat every five minutes: is the public website answering, and is the database up? */
export async function recordUptime() {
  const started = Date.now();
  let status = 0;
  try {
    const res = await fetch(config.siteUrl, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(8000) });
    status = res.status;
  } catch { status = 0; }
  const db = await one('SELECT 1 AS up').then(() => true, () => false);
  await insert('uptime_checks', { ok: status > 0 && status < 500 && db ? 1 : 0, ms: Date.now() - started, status });
}

const range = (month) => {
  const [y, m] = month.split('-').map(Number);
  return [sqlDate(new Date(Date.UTC(y, m - 1, 1))), sqlDate(new Date(Date.UTC(y, m, 1)))];
};

export async function monthlyReport(month) {
  const [from, to] = range(month);
  const between = 'created_at >= ? AND created_at < ?';
  const [leadsByType, leadsBySource, leadsByStage, bookings, signups, uptime, backups, failedLogins, notices, posts, reviewReqs, conversations, campaigns] = await Promise.all([
    query(`SELECT type, COUNT(*) AS total FROM leads WHERE ${between} GROUP BY type ORDER BY total DESC`, [from, to]),
    query(`SELECT COALESCE(NULLIF(source, ''), 'direct') AS source, COUNT(*) AS total FROM leads WHERE ${between} GROUP BY 1 ORDER BY total DESC LIMIT 8`, [from, to]),
    query(`SELECT stage, COUNT(*) AS total FROM leads WHERE ${between} GROUP BY stage`, [from, to]),
    one(`SELECT COUNT(*) AS total FROM leads WHERE type = 'booking' AND ${between}`, [from, to]),
    one("SELECT COUNT(*) AS total FROM subscribers WHERE status = 'confirmed' AND confirmed_at >= ? AND confirmed_at < ?", [from, to]),
    one('SELECT COUNT(*) AS checks, COALESCE(SUM(ok), 0) AS ok, COALESCE(AVG(ms), 0) AS ms FROM uptime_checks WHERE at >= ? AND at < ?', [from, to]),
    one("SELECT COUNT(*) AS total, COALESCE(SUM(status = 'failed'), 0) AS failed FROM backups WHERE created_at >= ? AND created_at < ?", [from, to]).catch(() => ({ total: 0, failed: 0 })),
    one("SELECT COUNT(*) AS total FROM login_history WHERE success = 0 AND created_at >= ? AND created_at < ?", [from, to]).catch(() => ({ total: 0 })),
    one("SELECT COALESCE(SUM(status = 'failed'), 0) AS failed, COALESCE(SUM(status = 'sent'), 0) AS sent FROM notifications WHERE created_at >= ? AND created_at < ?", [from, to]),
    query("SELECT title, publish_at FROM posts WHERE status = 'published' AND publish_at >= ? AND publish_at < ? ORDER BY publish_at", [from, to]),
    one('SELECT COUNT(*) AS total FROM projects WHERE review_requested_at >= ? AND review_requested_at < ?', [from, to]),
    one('SELECT COUNT(*) AS total FROM conversations WHERE created_at >= ? AND created_at < ?', [from, to]),
    query("SELECT name, channel FROM campaigns WHERE status = 'sent' AND finished_at >= ? AND finished_at < ?", [from, to]),
  ]);
  const ga = await one("SELECT data, fetched_at FROM analytics_cache WHERE k = 'ga4'").catch(() => null);
  const gsc = await one("SELECT data FROM analytics_cache WHERE k = 'searchConsole'").catch(() => null);
  const total = leadsByType.reduce((n, r) => n + r.total, 0);
  const won = leadsByStage.find((s) => s.stage === 'won')?.total || 0;
  const uptimePct = uptime.checks ? Math.round((Number(uptime.ok) / uptime.checks) * 10000) / 100 : null;

  const notes = [];
  if (uptimePct !== null && uptimePct < 99.9) notes.push(`Uptime was ${uptimePct}%, below the 99.9% target. Check the Server page for the cause.`);
  if (uptimePct === null) notes.push('No uptime checks were recorded this month (the API may have been off). Also set up an external monitor such as UptimeRobot.');
  if (Number(backups.failed)) notes.push(`${backups.failed} backup(s) failed. Run a backup from Dashboard > Server and check disk space.`);
  if (!backups.total) notes.push('No backups were recorded this month. Check the nightly job and the backup folder.');
  if (Number(notices.failed)) notes.push(`${notices.failed} message(s) could not be delivered. Check the email and WhatsApp settings.`);
  if (!posts.length) notes.push('No blog posts were published. Check the Blog scheduler.');
  if (!total) notes.push('No enquiries were recorded. Test the forms and the WhatsApp alert.');
  if (!ga) notes.push('Google Analytics data is not connected. Add the Google service account to see visitors and sources.');
  if (failedLogins.total > 20) notes.push(`${failedLogins.total} failed sign-in attempts. Review the login history and blocked IPs.`);
  if (!notes.length) notes.push('Nothing needs attention this month.');

  return {
    month, generatedAt: new Date().toISOString(),
    enquiries: { total, won, byType: leadsByType, bySource: leadsBySource, byStage: leadsByStage, bookings: bookings.total, newsletter: signups.total, chats: conversations.total },
    uptime: { checks: uptime.checks, percent: uptimePct, averageMs: Math.round(Number(uptime.ms)), target: 99.9 },
    visitors: ga?.data ? { ...ga.data, fetchedAt: ga.fetched_at } : null,
    search: gsc?.data ? { keywords: (gsc.data.keywords || []).slice(0, 8), indexing: gsc.data.indexing || [] } : null,
    content: { posts: posts.map((p) => p.title), reviewRequests: reviewReqs.total, campaigns },
    operations: { backups: backups.total, backupsFailed: Number(backups.failed), messagesSent: Number(notices.sent), messagesFailed: Number(notices.failed), failedLogins: failedLogins.total },
    recommendations: notes,
  };
}

const previousMonth = () => { const d = new Date(Date.now() + 3 * 3600000); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); };

export function reportText(r) {
  const lines = [`Pawil Ventures website report for ${r.month}`, '',
    `Uptime: ${r.uptime.percent ?? 'no data'}% (target ${r.uptime.target}%)`,
    `Enquiries: ${r.enquiries.total} (won: ${r.enquiries.won}); bookings: ${r.enquiries.bookings}; newsletter sign-ups: ${r.enquiries.newsletter}; chats: ${r.enquiries.chats}`,
    r.visitors ? `Visitors (last 28 days at last refresh): ${r.visitors.visitors}` : 'Visitors: Google Analytics not connected',
    `Blog posts published: ${r.content.posts.length}`, `Backups: ${r.operations.backups} (failed: ${r.operations.backupsFailed})`,
    `Messages sent: ${r.operations.messagesSent}; failed: ${r.operations.messagesFailed}`, '', 'Recommendations:', ...r.recommendations.map((n) => `- ${n}`),
    '', `Full report: ${config.siteUrl}/admin/report?month=${r.month}`];
  return lines.join(String.fromCharCode(10));
}

/** Emails the full PDF report (Analytics, Search Console, Clarity and enquiries) to the team alert addresses. */
export async function emailReportPdf(month) {
  const emails = ((await getGroup('email')).alertEmails || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!emails.length) return 0;
  const { reportPdf } = await import('./reportPdf.js');
  const { sendMail } = await import('./mailer.js');
  const content = await reportPdf(month);
  await sendMail({ to: emails.join(', '), subject: `Pawil Ventures website report: ${month} (PDF)`, text: `The website report for ${month} is attached as a PDF.\n\nIt combines Google Analytics, Google Search Console, Microsoft Clarity and the website's enquiries.`, attachments: [{ filename: `pawil-website-report-${month}.pdf`, content, contentType: 'application/pdf' }] });
  return emails.length;
}

/** On the first days of the month, email last month's summary to the team once. */
export async function sendMonthlyReport() {
  const month = previousMonth();
  if ((await getSetting('job:monthly-report')) === month) return;
  const day = new Date(Date.now() + 3 * 3600000).getUTCDate();
  if (day > 7) return;
  await alertTeam(`Monthly website report: ${month}`, reportText(await monthlyReport(month)));
  await emailReportPdf(month).catch(() => {}); // the text alert above has already gone out
  const { setSetting } = await import('../db.js');
  await setSetting('job:monthly-report', month);
}

// Website Metrics: one screen with what Google Analytics 4, Google Search Console, Microsoft Clarity and Bing Webmaster
// Tools know about the website, plus the website's own visit counter, which works with no account at all.
// Outside services are asked at most a few times a day and their answers are kept in analytics_cache.
import { createHash, randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { getSetting, one, query, setSetting } from '../db.js';
import { clip, sqlDate } from '../lib/util.js';
import { getGroup } from './runtime.js';

/* ---------- The website's own counter ---------- */

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|uptime|monitor|facebookexternalhit|whatsapp\/|curl|wget|python|node-fetch/i;

export function parseAgent(ua = '') {
  const browser = /Edg(e|A|iOS)?\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet'
    : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Other';
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iOS'
    : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : 'Other';
  const device = /iPad|Tablet|PlayBook|Silk/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? 'tablet'
    : /Mobi|iPhone|iPod|Android/.test(ua) ? 'mobile' : 'desktop';
  return { browser, os, device };
}

const SOURCES = [[/google\./, 'Google'], [/bing\.com/, 'Bing'], [/yahoo\./, 'Yahoo'], [/duckduckgo/, 'DuckDuckGo'], [/chatgpt|openai/, 'ChatGPT'],
  [/perplexity/, 'Perplexity'], [/gemini\.google|bard\.google/, 'Gemini'], [/claude\.ai/, 'Claude'], [/copilot\.microsoft/, 'Copilot'],
  [/facebook|fb\.com/, 'Facebook'], [/instagram/, 'Instagram'], [/tiktok/, 'TikTok'], [/linkedin|lnkd\.in/, 'LinkedIn'], [/whatsapp|wa\.me/, 'WhatsApp'],
  [/t\.co$|twitter|x\.com/, 'X (Twitter)'], [/youtube/, 'YouTube'], [/yellowpages/, 'Yellow Pages']];

let salt = null;
export async function recordView(req) {
  const ua = req.get('user-agent') || '';
  if (BOT.test(ua) || req.get('sec-purpose') === 'prefetch') return;
  const path = clip(String(req.body?.path || ''), 190).split(/[?#]/)[0];
  if (!/^\/[^\s]*$/.test(path) || /^\/(admin|pvl|api|newsletter)(\/|$)/.test(path)) return;
  let referrer = null;
  try {
    const host = new URL(String(req.body?.ref || '')).hostname.replace(/^www\./, '');
    if (host && host !== new URL(config.siteUrl).hostname.replace(/^www\./, '')) referrer = clip(host, 120);
  } catch { /* typed in, bookmark or app */ }
  const utm = clip(String(req.body?.utm || ''), 80).toLowerCase();
  const source = utm || (referrer ? (SOURCES.find(([re]) => re.test(referrer))?.[1] || referrer) : 'Direct');
  salt ||= (await getSetting('view_salt', null)) || await (async () => { const s = randomBytes(16).toString('hex'); await setSetting('view_salt', s); return s; })();
  const day = new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10); // Kenya time
  const visitor = createHash('sha256').update(`${salt}|${day}|${req.ip}|${ua}`).digest('hex').slice(0, 16);
  const country = /^[A-Z]{2}$/.test(req.get('cf-ipcountry') || '') ? req.get('cf-ipcountry') : null;
  await query('INSERT INTO page_views SET ?', [{
    at: sqlDate(), path, referrer, source: clip(source, 80), ...parseAgent(ua), country, visitor, first_visit: req.body?.first ? 1 : 0,
  }]);
}

const since = (days) => sqlDate(new Date(Date.now() - days * 86400000));

/** Visits, people, pages, sources, browsers and devices from the website's own counter. */
export async function ownMetrics(days) {
  const from = since(days);
  const previous = since(days * 2);
  const group = (column, limit = 10) => query(`SELECT ${column} AS label, COUNT(DISTINCT visitor) AS value FROM page_views WHERE at >= ? GROUP BY ${column} ORDER BY value DESC LIMIT ${limit}`, [from]);
  const [totals, before, daily, monthly, pages, sources, browsers, devices, systems, countries] = await Promise.all([
    one('SELECT COUNT(*) AS views, COUNT(DISTINCT visitor) AS visits, SUM(first_visit) AS newVisitors FROM page_views WHERE at >= ?', [from]),
    one('SELECT COUNT(*) AS views, COUNT(DISTINCT visitor) AS visits, SUM(first_visit) AS newVisitors FROM page_views WHERE at >= ? AND at < ?', [previous, from]),
    query('SELECT SUBSTR(at, 1, 10) AS day, COUNT(*) AS views, COUNT(DISTINCT visitor) AS visits FROM page_views WHERE at >= ? GROUP BY SUBSTR(at, 1, 10) ORDER BY day', [from]),
    query('SELECT SUBSTR(at, 1, 7) AS month, COUNT(*) AS views, COUNT(DISTINCT visitor) AS visits FROM page_views WHERE at >= ? GROUP BY SUBSTR(at, 1, 7) ORDER BY month', [since(366)]),
    query('SELECT path AS label, COUNT(*) AS value FROM page_views WHERE at >= ? GROUP BY path ORDER BY value DESC LIMIT 12', [from]),
    group('source'), group('browser'), group('device'), group('os'), group('country'),
  ]);
  const n = (row) => ({ views: Number(row?.views) || 0, visits: Number(row?.visits) || 0, newVisitors: Number(row?.newVisitors) || 0 });
  return { totals: n(totals), previous: n(before), daily, monthly, pages, sources, browsers, devices, systems, countries: countries.filter((c) => c.label) };
}

/* ---------- Google (Analytics 4 and Search Console) ---------- */

async function googleAccount() {
  const { googleServiceAccount } = await getGroup('metrics');
  if (googleServiceAccount) return JSON.parse(googleServiceAccount);
  if (config.env.GOOGLE_SERVICE_ACCOUNT_FILE) return JSON.parse(await readFile(config.env.GOOGLE_SERVICE_ACCOUNT_FILE, 'utf8'));
  return null;
}

async function googleToken(scope) {
  const account = await googleAccount();
  const assertion = jwt.sign({ scope }, account.private_key, { algorithm: 'RS256', issuer: account.client_email, audience: account.token_uri, expiresIn: 3600 });
  const res = await fetch(account.token_uri, { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }), signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`Google sign-in failed (${res.status}). Check the service account key.`);
  return (await res.json()).access_token;
}

async function post(url, token, body) {
  const res = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`${res.status}: ${(await res.text()).slice(0, 240)}`);
  return res.json();
}

async function fetchGa4(days) {
  const { ga4PropertyId } = await getGroup('metrics');
  const token = await googleToken('https://www.googleapis.com/auth/analytics.readonly');
  const range = [{ startDate: `${days}daysAgo`, endDate: 'today' }];
  const report = (body) => post(`https://analyticsdata.googleapis.com/v1beta/properties/${ga4PropertyId}:runReport`, token, { dateRanges: range, ...body });
  const rows = (data) => (data.rows || []).map((r) => ({ label: r.dimensionValues?.[0]?.value, values: r.metricValues.map((m) => Number(m.value)) }));
  const list = async (dimension, metric = 'activeUsers', limit = 10) => rows(await report({ dimensions: [{ name: dimension }], metrics: [{ name: metric }], limit, orderBys: [{ metric: { metricName: metric }, desc: true }] }))
    .map((r) => ({ label: r.label, value: r.values[0] }));
  const totalsMetrics = ['activeUsers', 'newUsers', 'sessions', 'screenPageViews', 'averageSessionDuration', 'engagementRate', 'bounceRate'];
  const [totals, daily, monthly, pages, browsers, devices, systems, channels, sources, cities] = await Promise.all([
    report({ metrics: totalsMetrics.map((name) => ({ name })) }),
    report({ dimensions: [{ name: 'date' }], metrics: [{ name: 'activeUsers' }, { name: 'sessions' }, { name: 'screenPageViews' }], orderBys: [{ dimension: { dimensionName: 'date' } }], limit: 400 }),
    post(`https://analyticsdata.googleapis.com/v1beta/properties/${ga4PropertyId}:runReport`, token, { dateRanges: [{ startDate: '365daysAgo', endDate: 'today' }], dimensions: [{ name: 'yearMonth' }], metrics: [{ name: 'activeUsers' }, { name: 'newUsers' }, { name: 'sessions' }], orderBys: [{ dimension: { dimensionName: 'yearMonth' } }] }),
    list('pagePath', 'screenPageViews', 12), list('browser'), list('deviceCategory'), list('operatingSystem'),
    list('sessionDefaultChannelGroup', 'sessions'), list('sessionSource', 'sessions'), list('city'),
  ]);
  const t = totals.rows?.[0]?.metricValues.map((m) => Number(m.value)) || [];
  return {
    totals: Object.fromEntries(totalsMetrics.map((name, i) => [name, t[i] || 0])),
    daily: rows(daily).map((r) => ({ day: `${r.label.slice(0, 4)}-${r.label.slice(4, 6)}-${r.label.slice(6)}`, users: r.values[0], sessions: r.values[1], views: r.values[2] })),
    monthly: rows(monthly).map((r) => ({ month: `${r.label.slice(0, 4)}-${r.label.slice(4)}`, users: r.values[0], newUsers: r.values[1], sessions: r.values[2] })),
    pages, browsers, devices, systems, channels, sources, cities,
  };
}

async function fetchSearchConsole(days) {
  const { gscSiteUrl } = await getGroup('metrics');
  const token = await googleToken('https://www.googleapis.com/auth/webmasters.readonly');
  const day = (ago) => new Date(Date.now() - ago * 86400000).toISOString().slice(0, 10);
  const ask = (body) => post(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(gscSiteUrl)}/searchAnalytics/query`, token, { startDate: day(days + 2), endDate: day(2), ...body });
  const [totals, daily, queries, pages, devices] = await Promise.all([
    ask({}), ask({ dimensions: ['date'], rowLimit: 500 }), ask({ dimensions: ['query'], rowLimit: 25 }), ask({ dimensions: ['page'], rowLimit: 12 }), ask({ dimensions: ['device'] }),
  ]);
  const row = (r) => ({ label: r.keys?.[0], clicks: r.clicks, impressions: r.impressions, ctr: r.ctr, position: r.position });
  const t = totals.rows?.[0] || {};
  return {
    totals: { clicks: t.clicks || 0, impressions: t.impressions || 0, ctr: t.ctr || 0, position: t.position || 0 },
    daily: (daily.rows || []).map(row), queries: (queries.rows || []).map(row),
    pages: (pages.rows || []).map(row).map((r) => ({ ...r, label: r.label.replace(/^https?:\/\/[^/]+/, '') || '/' })), devices: (devices.rows || []).map(row),
  };
}

/* ---------- Microsoft Clarity (Data Export API: the last 1 to 3 days, 10 requests a day) ---------- */

async function fetchClarity() {
  const { clarityToken } = await getGroup('metrics');
  const ask = async (dimension) => {
    const url = `https://www.clarity.ms/export-data/api/v1/project-live-insights?numOfDays=3${dimension ? `&dimension1=${dimension}` : ''}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${clarityToken}`, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`Clarity ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return res.json();
  };
  const metric = (data, name) => (Array.isArray(data) ? data : []).find((m) => m.metricName === name)?.information || [];
  const [all, byDevice, byBrowser, byOs] = await Promise.all([ask(''), ask('Device'), ask('Browser'), ask('OS')]);
  const traffic = metric(all, 'Traffic')[0] || {};
  const per = (data, key) => metric(data, 'Traffic').map((r) => ({ label: r[key] || 'Other', value: Number(r.totalSessionCount) || 0 })).sort((a, b) => b.value - a.value);
  const first = (name, field) => Number(metric(all, name)[0]?.[field]) || 0;
  return {
    totals: {
      sessions: Number(traffic.totalSessionCount) || 0, bots: Number(traffic.totalBotSessionCount) || 0, users: Number(traffic.distinctUserCount) || 0,
      pagesPerSession: Number(traffic.pagesPerSessionPercentage) || 0, scrollDepth: first('ScrollDepth', 'averageScrollDepth'),
      engagementSeconds: first('EngagementTime', 'activeTime'), rageClicks: first('RageClickCount', 'subTotal'), deadClicks: first('DeadClickCount', 'subTotal'),
      quickBacks: first('QuickbackClick', 'subTotal'), scriptErrors: first('ScriptErrorCount', 'subTotal'),
    },
    devices: per(byDevice, 'Device'), browsers: per(byBrowser, 'Browser'), systems: per(byOs, 'OS'),
    pages: metric(all, 'PopularPages').map((r) => ({ label: String(r.url || '').replace(/^https?:\/\/[^/]+/, '') || '/', value: Number(r.visitsCount) || 0 })).slice(0, 10),
  };
}

/* ---------- Bing Webmaster Tools ---------- */

async function fetchBing(days) {
  const { bingApiKey, bingSiteUrl } = await getGroup('metrics');
  const site = bingSiteUrl || `${config.siteUrl}/`;
  const ask = async (method) => {
    const res = await fetch(`https://ssl.bing.com/webmaster/api.svc/json/${method}?siteUrl=${encodeURIComponent(site)}&apikey=${encodeURIComponent(bingApiKey)}`, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`Bing ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return (await res.json()).d || [];
  };
  const date = (v) => new Date(Number(String(v).match(/\d+/)?.[0]) || 0).toISOString().slice(0, 10);
  const cutoff = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
  const [traffic, queries, pages, crawl] = await Promise.all([ask('GetRankAndTrafficStats'), ask('GetQueryStats'), ask('GetPageStats'), ask('GetCrawlStats').catch(() => [])]);
  const daily = traffic.map((r) => ({ day: date(r.Date), clicks: r.Clicks, impressions: r.Impressions })).filter((r) => r.day >= cutoff).sort((a, b) => a.day.localeCompare(b.day));
  const sum = (rows) => Object.values(rows.reduce((all, r) => {
    const item = (all[r.Query] ||= { label: r.Query, clicks: 0, impressions: 0, position: r.AvgImpressionPosition });
    item.clicks += r.Clicks; item.impressions += r.Impressions;
    return all;
  }, {})).sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions);
  const lastCrawl = crawl.at(-1);
  return {
    totals: { clicks: daily.reduce((n, r) => n + r.clicks, 0), impressions: daily.reduce((n, r) => n + r.impressions, 0), indexed: lastCrawl?.InIndex ?? null, crawlErrors: lastCrawl?.CrawlErrors ?? null },
    daily, queries: sum(queries).slice(0, 20), pages: sum(pages).slice(0, 12).map((r) => ({ ...r, label: r.label.replace(/^https?:\/\/[^/]+/, '') || '/' })),
  };
}

/* ---------- Refresh and read ---------- */

export async function metricsStatus() {
  const g = await getGroup('metrics');
  const google = Boolean(g.googleServiceAccount || config.env.GOOGLE_SERVICE_ACCOUNT_FILE);
  return { ga4: google && Boolean(g.ga4PropertyId), searchConsole: google && Boolean(g.gscSiteUrl), clarity: Boolean(g.clarityToken), bing: Boolean(g.bingApiKey) };
}

const save = async (key, data) => {
  const json = JSON.stringify(data);
  const now = sqlDate();
  await query('INSERT INTO analytics_cache (k, data, fetched_at) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE data = ?, fetched_at = ?', [key, json, now, json, now]);
};

export const RANGES = [7, 28, 90, 365];

/** Asks every connected service again. Clarity allows 10 requests a day (4 per refresh), so it is asked at most every 4 hours. */
export async function refreshMetrics({ force = false } = {}) {
  const status = await metricsStatus();
  const errors = [];
  const tasks = [];
  for (const days of RANGES) {
    if (status.ga4) tasks.push([`m:ga4:${days}`, 'Google Analytics', () => fetchGa4(days)]);
    if (status.searchConsole) tasks.push([`m:gsc:${days}`, 'Search Console', () => fetchSearchConsole(days)]);
    if (status.bing) tasks.push([`m:bing:${days}`, 'Bing Webmaster Tools', () => fetchBing(days)]);
  }
  if (status.clarity) {
    const last = await one("SELECT fetched_at FROM analytics_cache WHERE k = 'm:clarity'");
    if (force || !last || Date.now() - new Date(last.fetched_at).getTime() > 4 * 3600000) tasks.push(['m:clarity', 'Microsoft Clarity', fetchClarity]);
  }
  const failed = new Set();
  for (const [key, name, load] of tasks) {
    if (failed.has(name)) continue; // one clear message per service, not one per date range
    try { await save(key, await load()); } catch (error) { failed.add(name); errors.push(`${name}: ${error.message}`); }
  }
  return errors;
}

/* ---------- One calendar month, for the monthly PDF report ---------- */

const monthDays = (month) => {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const last = new Date(Date.UTC(y, m, 0));
  const today = new Date(Date.now() + 3 * 3600000);
  const end = last > today ? today : last;
  return { from: first.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10), lastDay: last.toISOString().slice(0, 10) };
};
export const previousMonthOf = (month) => { const [y, m] = month.split('-').map(Number); return new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7); };

async function monthGa4(month) {
  const { ga4PropertyId } = await getGroup('metrics');
  const { from, to } = monthDays(month);
  const token = await googleToken('https://www.googleapis.com/auth/analytics.readonly');
  const report = (body) => post(`https://analyticsdata.googleapis.com/v1beta/properties/${ga4PropertyId}:runReport`, token, { dateRanges: [{ startDate: from, endDate: to }], ...body });
  const rows = (data) => (data.rows || []).map((r) => ({ label: r.dimensionValues?.[0]?.value, values: r.metricValues.map((m) => Number(m.value)) }));
  const list = async (dimension, metric = 'activeUsers', limit = 10) => rows(await report({ dimensions: [{ name: dimension }], metrics: [{ name: metric }], limit, orderBys: [{ metric: { metricName: metric }, desc: true }] }))
    .map((r) => ({ label: r.label, value: r.values[0] }));
  const totalsMetrics = ['activeUsers', 'newUsers', 'sessions', 'screenPageViews', 'averageSessionDuration', 'engagementRate', 'bounceRate'];
  const [totals, daily, pages, devices, channels, sources, cities] = await Promise.all([
    report({ metrics: totalsMetrics.map((name) => ({ name })) }),
    report({ dimensions: [{ name: 'date' }], metrics: [{ name: 'activeUsers' }, { name: 'sessions' }, { name: 'screenPageViews' }], orderBys: [{ dimension: { dimensionName: 'date' } }], limit: 40 }),
    list('pagePath', 'screenPageViews', 10), list('deviceCategory'), list('sessionDefaultChannelGroup', 'sessions', 8), list('sessionSource', 'sessions', 8), list('city', 'activeUsers', 8),
  ]);
  const t = totals.rows?.[0]?.metricValues.map((m) => Number(m.value)) || [];
  return {
    totals: Object.fromEntries(totalsMetrics.map((name, i) => [name, t[i] || 0])),
    daily: rows(daily).map((r) => ({ day: `${r.label.slice(0, 4)}-${r.label.slice(4, 6)}-${r.label.slice(6)}`, users: r.values[0], sessions: r.values[1], views: r.values[2] })),
    pages, devices, channels, sources, cities,
  };
}

async function monthSearchConsole(month) {
  const { gscSiteUrl } = await getGroup('metrics');
  const { from, to } = monthDays(month);
  const token = await googleToken('https://www.googleapis.com/auth/webmasters.readonly');
  const ask = (body) => post(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(gscSiteUrl)}/searchAnalytics/query`, token, { startDate: from, endDate: to, ...body });
  const [totals, daily, queries, pages, devices, countries] = await Promise.all([
    ask({}), ask({ dimensions: ['date'], rowLimit: 40 }), ask({ dimensions: ['query'], rowLimit: 15 }), ask({ dimensions: ['page'], rowLimit: 10 }), ask({ dimensions: ['device'] }), ask({ dimensions: ['country'], rowLimit: 8 }),
  ]);
  const row = (r) => ({ label: r.keys?.[0], clicks: r.clicks, impressions: r.impressions, ctr: r.ctr, position: r.position });
  const t = totals.rows?.[0] || {};
  return {
    totals: { clicks: t.clicks || 0, impressions: t.impressions || 0, ctr: t.ctr || 0, position: t.position || 0 },
    daily: (daily.rows || []).map(row), queries: (queries.rows || []).map(row),
    pages: (pages.rows || []).map(row).map((r) => ({ ...r, label: r.label.replace(/^https?:\/\/[^/]+/, '') || '/' })),
    devices: (devices.rows || []).map(row), countries: (countries.rows || []).map(row),
  };
}

/** Clarity's API only looks back 1 to 3 days, so one day is saved every night and a month is added up from those days. */
export async function snapshotClarityDay() {
  const { clarityToken } = await getGroup('metrics');
  if (!clarityToken) return;
  const ask = async (dimension) => {
    const res = await fetch(`https://www.clarity.ms/export-data/api/v1/project-live-insights?numOfDays=1${dimension ? `&dimension1=${dimension}` : ''}`, { headers: { Authorization: `Bearer ${clarityToken}`, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`Clarity ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return res.json();
  };
  const metric = (data, name) => (Array.isArray(data) ? data : []).find((m) => m.metricName === name)?.information || [];
  const [all, byDevice] = await Promise.all([ask(''), ask('Device')]);
  const traffic = metric(all, 'Traffic')[0] || {};
  const first = (name, field) => Number(metric(all, name)[0]?.[field]) || 0;
  const day = new Date(Date.now() + 3 * 3600000 - 86400000).toISOString().slice(0, 10); // yesterday, Kenya time
  await save(`m:clarity:d:${day}`, {
    sessions: Number(traffic.totalSessionCount) || 0, bots: Number(traffic.totalBotSessionCount) || 0, users: Number(traffic.distinctUserCount) || 0,
    pagesPerSession: Number(traffic.pagesPerSessionPercentage) || 0, scrollDepth: first('ScrollDepth', 'averageScrollDepth'),
    engagementSeconds: first('EngagementTime', 'activeTime'), rageClicks: first('RageClickCount', 'subTotal'), deadClicks: first('DeadClickCount', 'subTotal'),
    quickBacks: first('QuickbackClick', 'subTotal'), scriptErrors: first('ScriptErrorCount', 'subTotal'),
    devices: metric(byDevice, 'Traffic').map((r) => ({ label: r.Device || 'Other', value: Number(r.totalSessionCount) || 0 })),
    pages: metric(all, 'PopularPages').map((r) => ({ label: String(r.url || '').replace(/^https?:\/\/[^/]+/, '') || '/', value: Number(r.visitsCount) || 0 })).slice(0, 10),
  });
}

async function monthClarity(month) {
  const saved = await query('SELECT k, data FROM analytics_cache WHERE k >= ? AND k < ? ORDER BY k', [`m:clarity:d:${month}-01`, `m:clarity:d:${month}-99`]);
  if (!saved.length) return null;
  const days = saved.map((r) => ({ day: r.k.slice(-10), ...(typeof r.data === 'string' ? JSON.parse(r.data) : r.data) }));
  const sum = (key) => days.reduce((n, d) => n + (Number(d[key]) || 0), 0);
  const sessions = sum('sessions');
  const weighted = (key) => (sessions ? days.reduce((n, d) => n + (Number(d[key]) || 0) * (Number(d.sessions) || 0), 0) / sessions : 0);
  const merge = (key) => Object.entries(days.flatMap((d) => d[key] || []).reduce((all, r) => ({ ...all, [r.label]: (all[r.label] || 0) + r.value }), {}))
    .map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, 10);
  return {
    daysRecorded: days.length, firstDay: days[0].day, lastDay: days.at(-1).day,
    totals: {
      sessions, bots: sum('bots'), users: sum('users'), pagesPerSession: weighted('pagesPerSession'), scrollDepth: weighted('scrollDepth'), engagementSeconds: weighted('engagementSeconds'),
      rageClicks: sum('rageClicks'), deadClicks: sum('deadClicks'), quickBacks: sum('quickBacks'), scriptErrors: sum('scriptErrors'),
    },
    daily: days.map((d) => ({ day: d.day, sessions: d.sessions, users: d.users })), devices: merge('devices'), pages: merge('pages'),
  };
}

/** A month of one Google service, kept in analytics_cache: final once fetched four days after the month ended, otherwise asked again after six hours. */
async function cachedMonth(key, month, load) {
  const row = await one('SELECT data, fetched_at FROM analytics_cache WHERE k = ?', [key]);
  const data = row && (typeof row.data === 'string' ? JSON.parse(row.data) : row.data);
  const fetched = row ? new Date(row.fetched_at).getTime() : 0;
  const final = fetched > new Date(`${monthDays(month).lastDay}T00:00:00Z`).getTime() + 5 * 86400000;
  if (row && (final || Date.now() - fetched < 6 * 3600000)) return data;
  try { const fresh = await load(month); await save(key, fresh); return fresh; } catch (error) { return data || { error: error.message }; }
}

/** Google Analytics, Search Console and Clarity for one calendar month, with the month before for comparison. */
export async function monthMetrics(month) {
  const status = await metricsStatus();
  const before = previousMonthOf(month);
  const [ga4, ga4Before, gsc, gscBefore, clarity, clarityBefore] = await Promise.all([
    status.ga4 ? cachedMonth(`r:ga4:${month}`, month, monthGa4) : null,
    status.ga4 ? cachedMonth(`r:ga4:${before}`, before, monthGa4) : null,
    status.searchConsole ? cachedMonth(`r:gsc:${month}`, month, monthSearchConsole) : null,
    status.searchConsole ? cachedMonth(`r:gsc:${before}`, before, monthSearchConsole) : null,
    monthClarity(month), monthClarity(before),
  ]);
  // The website's own counter, so the report has visitor figures even before Google is connected.
  const span = (m) => { const d = monthDays(m); return [`${d.from} 00:00:00`, `${d.lastDay} 23:59:59`]; };
  const [from, to] = span(month);
  const group = (column, limit = 8) => query(`SELECT ${column} AS label, COUNT(DISTINCT visitor) AS value FROM page_views WHERE at >= ? AND at <= ? GROUP BY ${column} ORDER BY value DESC LIMIT ${limit}`, [from, to]);
  const [totals, totalsBefore, daily, pages, sources, devices] = await Promise.all([
    one('SELECT COUNT(*) AS views, COUNT(DISTINCT visitor) AS visits FROM page_views WHERE at >= ? AND at <= ?', [from, to]),
    one('SELECT COUNT(*) AS views, COUNT(DISTINCT visitor) AS visits FROM page_views WHERE at >= ? AND at <= ?', span(before)),
    query('SELECT SUBSTR(at, 1, 10) AS day, COUNT(*) AS views, COUNT(DISTINCT visitor) AS visits FROM page_views WHERE at >= ? AND at <= ? GROUP BY SUBSTR(at, 1, 10) ORDER BY day', [from, to]),
    query('SELECT path AS label, COUNT(*) AS value FROM page_views WHERE at >= ? AND at <= ? GROUP BY path ORDER BY value DESC LIMIT 10', [from, to]),
    group('source'), group('device'),
  ]);
  const n = (r) => ({ views: Number(r?.views) || 0, visits: Number(r?.visits) || 0 });
  const own = { totals: n(totals), previous: n(totalsBefore), daily: daily.map((d) => ({ day: d.day, views: Number(d.views), visits: Number(d.visits) })), pages, sources, devices };
  return { status, ga4, ga4Before, gsc, gscBefore, clarity, clarityBefore, own };
}

export async function readMetrics(days) {
  const range = RANGES.includes(days) ? days : 28;
  const [own, cached, status] = await Promise.all([
    ownMetrics(range),
    query('SELECT k, data, fetched_at FROM analytics_cache WHERE k IN (?, ?, ?, ?)', [`m:ga4:${range}`, `m:gsc:${range}`, `m:bing:${range}`, 'm:clarity']),
    metricsStatus(),
  ]);
  const get = (prefix) => { const r = cached.find((c) => c.k.startsWith(prefix)); return r ? { ...(typeof r.data === 'string' ? JSON.parse(r.data) : r.data), fetchedAt: r.fetched_at } : null; };
  return { days: range, own, ga4: get('m:ga4'), searchConsole: get('m:gsc'), bing: get('m:bing'), clarity: get('m:clarity'), status };
}

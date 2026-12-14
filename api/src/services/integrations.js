// Cloudflare Turnstile, newsletter providers, and Google Analytics / Search Console.
import { readFile } from 'node:fs/promises';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { getSetting, query } from '../db.js';
import { HttpError, sqlDate } from '../lib/util.js';
import { getGroup } from './runtime.js';

const env = config.env;

export const CAPTCHA_PROVIDERS = ['turnstile', 'recaptcha-v2', 'recaptcha-v3', 'none'];

/** The spam-check provider chosen in Settings. Older records without one keep Cloudflare Turnstile. */
export const captchaProviderFor = (site) => (CAPTCHA_PROVIDERS.includes(site?.captchaProvider) ? site.captchaProvider : 'turnstile');

/** Checks the token against whichever provider the dashboard chose. Returns quietly for "none". */
export async function verifyCaptcha(responseToken, ip) {
  const provider = captchaProviderFor(await getSetting('site', {}));
  if (provider === 'none') return;
  const cfg = await getGroup('integrations');
  const secret = provider === 'turnstile' ? cfg.turnstileSecret : cfg.recaptchaSecret;
  if (!secret) {
    if (config.production) throw new HttpError(503, 'Form protection is not configured. Please contact us on WhatsApp.');
    return;
  }
  const res = await fetch(provider === 'turnstile'
    ? 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
    : 'https://www.google.com/recaptcha/api/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret, response: responseToken || '', remoteip: ip }),
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json();
  if (!data.success) throw new HttpError(400, 'Spam check failed. Please try again.');
  // reCAPTCHA v3 returns a score (0 is bot-like, 1 is human-like). v2 has no score.
  if (provider === 'recaptcha-v3') {
    const min = Number(cfg.recaptchaMinScore) || 0.5;
    if (typeof data.score === 'number' && data.score < min) throw new HttpError(400, 'Spam check failed. Please try again.');
  }
}

export const googleConfigured = () => ({
  ga4: Boolean(env.GOOGLE_SERVICE_ACCOUNT_FILE && env.GA4_PROPERTY_ID),
  searchConsole: Boolean(env.GOOGLE_SERVICE_ACCOUNT_FILE && env.GSC_SITE_URL),
});

async function googleToken(scope) {
  const account = JSON.parse(await readFile(env.GOOGLE_SERVICE_ACCOUNT_FILE, 'utf8'));
  const assertion = jwt.sign(
    { scope }, account.private_key,
    { algorithm: 'RS256', issuer: account.client_email, audience: account.token_uri, expiresIn: 3600 });
  const res = await fetch(account.token_uri, {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  });
  if (!res.ok) throw new Error(`Google auth failed (${res.status})`);
  return (await res.json()).access_token;
}

async function googlePost(url, accessToken, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Google API ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

async function fetchGa4() {
  const access = await googleToken('https://www.googleapis.com/auth/analytics.readonly');
  const run = async (dimension, metric, limit = 10) => {
    const data = await googlePost(
      `https://analyticsdata.googleapis.com/v1beta/properties/${env.GA4_PROPERTY_ID}:runReport`, access, {
        dateRanges: [{ startDate: '28daysAgo', endDate: 'yesterday' }],
        dimensions: dimension ? [{ name: dimension }] : [],
        metrics: [{ name: metric }],
        limit,
      });
    return (data.rows || []).map((r) => ({
      label: r.dimensionValues?.[0]?.value || metric, value: Number(r.metricValues[0].value),
    }));
  };
  const [visitors, sources, topPages] = await Promise.all([
    run(null, 'activeUsers'), run('sessionDefaultChannelGroup', 'sessions'), run('pagePath', 'screenPageViews'),
  ]);
  return { visitors: visitors[0]?.value || 0, sources, topPages };
}

async function fetchSearchConsole() {
  const access = await googleToken('https://www.googleapis.com/auth/webmasters.readonly');
  const day = (ago) => new Date(Date.now() - ago * 86400000).toISOString().slice(0, 10);
  const site = encodeURIComponent(env.GSC_SITE_URL);
  const keywords = await googlePost(
    `https://www.googleapis.com/webmasters/v3/sites/${site}/searchAnalytics/query`, access,
    { startDate: day(30), endDate: day(2), dimensions: ['query'], rowLimit: 30 });

  // Indexing status for the main pages (URL Inspection API has a daily quota).
  const paths = ['/', '/services', '/projects', '/blog', '/contact'];
  const indexing = [];
  for (const pagePath of paths) {
    try {
      const result = await googlePost('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', access,
        { inspectionUrl: `${config.siteUrl}${pagePath}`, siteUrl: env.GSC_SITE_URL });
      indexing.push({ page: pagePath, state: result.inspectionResult?.indexStatusResult?.coverageState || 'Unknown' });
    } catch {
      indexing.push({ page: pagePath, state: 'Could not inspect' });
    }
  }
  return { keywords: keywords.rows || [], indexing };
}

/** Called daily by the scheduler (SLA: analytics refreshed daily) and on demand. */
export async function refreshAnalytics() {
  const configured = googleConfigured();
  const errors = [];
  for (const [key, enabled, load] of [
    ['ga4', configured.ga4, fetchGa4], ['searchConsole', configured.searchConsole, fetchSearchConsole]]) {
    if (!enabled) continue;
    try {
      const data = JSON.stringify(await load());
      const now = sqlDate();
      await query('INSERT INTO analytics_cache (k, data, fetched_at) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE data = ?, fetched_at = ?',
        [key, data, now, data, now]);
    } catch (error) {
      errors.push(`${key}: ${error.message}`);
    }
  }
  return errors;
}

export async function integrationStatus() {
  const site = await getSetting('site', {});
  const integrations = await getGroup('integrations');
  const provider = captchaProviderFor(site);
  return {
    ...googleConfigured(),
    turnstile: Boolean(integrations.turnstileSecret),
    captchaProvider: provider,
    captcha: provider === 'none' ? false : Boolean(provider === 'turnstile' ? integrations.turnstileSecret : integrations.recaptchaSecret),
    gtm: Boolean(site.gtmId),
    liveChat: Boolean(site.chatProvider && site.chatProvider !== 'none'),
    ai: Boolean((await getGroup('ai')).apiKey),
  };
}

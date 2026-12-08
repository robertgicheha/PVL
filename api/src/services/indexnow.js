// IndexNow tells Bing (and through it Copilot, DuckDuckGo, Yahoo, Ecosia), Yandex, Seznam and Naver about a new or
// changed page within minutes. Google reads the sitemap instead. The key is public by design: the web server
// publishes it at /<key>.txt to prove the site is ours.
import { randomBytes } from 'node:crypto';
import { config } from '../config.js';
import { getSetting, setSetting } from '../db.js';

export async function indexNowKey() {
  let key = await getSetting('indexnow_key', null);
  if (!key) {
    key = randomBytes(16).toString('hex');
    await setSetting('indexnow_key', key);
  }
  return key;
}

const publicSite = () => /^https:\/\/(?!localhost|127\.|\[::1\])/.test(config.siteUrl || '');

/** Never throws and never slows the save down: the request runs after the response. */
export function announce(paths) {
  const list = [...new Set(paths.filter(Boolean))];
  if (!list.length || !publicSite()) return;
  setImmediate(async () => {
    try {
      const key = await indexNowKey();
      const base = config.siteUrl.replace(/\/$/, '');
      await fetch('https://api.indexnow.org/indexnow', {
        method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, signal: AbortSignal.timeout(15000),
        body: JSON.stringify({ host: new URL(base).host, key, keyLocation: `${base}/${key}.txt`, urlList: list.map((p) => base + p) }),
      });
    } catch { /* search engines will still find the page through the sitemap */ }
  });
}

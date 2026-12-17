// Small helpers the pages use. They behave like the Nuxt functions the site was first written with,
// so the page templates stay the same, but this is plain Vue: no framework is hidden behind them.
import { ofetch } from 'ofetch';
import { effectScope, ref, watch } from 'vue';

export const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const apiUrl = (url) => (typeof url === 'string' && API_BASE && url.startsWith('/api')) ? `${API_BASE}${url}` : url;
export const assetUrl = (u) => (typeof u === 'string' && API_BASE && u.startsWith('/uploads/')) ? `${API_BASE}${u}` : u;

// Data the web server put in the page (serve/server.js, <script id="pv-data">): the first request for each address
// is answered from it without a round trip. Each answer is used once, so later visits to the page load fresh data.
const preloaded = (() => {
  if (typeof document === 'undefined') return {};
  try { return JSON.parse(document.getElementById('pv-data')?.textContent || '{}'); } catch { return {}; }
})();
const plain = (options) => (!options.method || String(options.method).toUpperCase() === 'GET')
  && !Object.values(options.query || options.params || {}).some((v) => v !== undefined && v !== null && v !== '');
export const $fetch = Object.assign((url, options = {}) => {
  if (typeof url === 'string' && plain(options)) {
    const key = url in preloaded ? url : (url.startsWith('/api') ? url : null);
    if (key && key in preloaded) {
      const value = preloaded[key];
      delete preloaded[key];
      return Promise.resolve(value);
    }
  }
  const target = apiUrl(url);
  const headers = { 'x-requested-with': 'pawil', ...(options.headers || {}) };
  return ofetch(target, { credentials: 'include', ...options, headers });
}, { raw: ofetch.raw, native: ofetch.native, create: ofetch.create });

const states = {};
/** A value shared by every component, like a tiny store. */
export function useState(key, init) {
  if (!(key in states)) states[key] = ref(init ? init() : undefined);
  return states[key];
}

/** A cookie as a ref. Objects are stored as JSON. Every caller gets the same ref, so a change is seen everywhere
 *  at once: tracking starts as soon as a visitor accepts, without reloading the page. */
const cookies = {};
export function useCookie(name, { maxAge, sameSite = 'lax' } = {}) {
  if (cookies[name]) return cookies[name];
  const read = () => {
    const hit = document.cookie.split('; ').find((c) => c.startsWith(`${name}=`));
    if (!hit) return null;
    try { return JSON.parse(decodeURIComponent(hit.slice(name.length + 1))); } catch { return null; }
  };
  const value = ref(read());
  cookies[name] = value;
  // Kept alive when the component that asked first is removed.
  effectScope(true).run(() => watch(value, (v) => {
    const body = v == null ? '' : encodeURIComponent(JSON.stringify(v));
    document.cookie = `${name}=${body}; path=/; SameSite=${sameSite}${v == null ? '; max-age=0' : maxAge ? `; max-age=${maxAge}` : ''}${location.protocol === 'https:' ? '; Secure' : ''}`;
  }, { deep: true }));
  return value;
}

export const useRuntimeConfig = () => ({ public: { siteUrl: import.meta.env.VITE_SITE_URL || location.origin, apiUrl: API_BASE } });

/** An error with an HTTP status. The app shows the 404 or error page when one is thrown while a page loads. */
export function createError({ statusCode = 500, statusMessage = '' } = {}) {
  const error = new Error(statusMessage || `Error ${statusCode}`);
  error.statusCode = statusCode;
  return error;
}

let router;
export const setRouter = (r) => { router = r; };
export const navigateTo = (to) => router.push(to);
export const clearError = ({ redirect = '/' } = {}) => { useState('app-error').value = null; return router.push(redirect); };

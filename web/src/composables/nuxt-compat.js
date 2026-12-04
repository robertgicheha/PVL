// Small helpers the pages use. They behave like the Nuxt functions the site was first written with,
// so the page templates stay the same, but this is plain Vue: no framework is hidden behind them.
import { ofetch } from 'ofetch';
import { effectScope, ref, watch } from 'vue';

export const $fetch = ofetch;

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

export const useRuntimeConfig = () => ({ public: { siteUrl: import.meta.env.VITE_SITE_URL || location.origin } });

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

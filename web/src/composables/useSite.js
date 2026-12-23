/** Public API fetch. Resolves to { data, error } with refs, like a small useFetch. */
export async function useApi(path, options = {}) {
  const data = ref(null);
  const error = ref(null);
  const load = async () => {
    // A dropped connection or a 5xx (the API restarting, a deploy) is tried again twice before it counts as an error.
    for (let attempt = 0; ; attempt++) {
      try { data.value = fixUploads(await $fetch(path, { ...options, query: toValue(options.query) })); error.value = null; return; } catch (e) {
        const status = e?.statusCode || e?.status || 0;
        if (attempt < 2 && (!status || status >= 500)) { await new Promise((r) => setTimeout(r, 600 * (attempt + 1))); continue; }
        error.value = e; return;
      }
    }
  };
  await load();
  // A reactive query (filters, page number) loads again when it changes.
  if (options.query && typeof options.query === 'object' && 'value' in options.query) watch(options.query, load);
  return { data, error };
}

/** Like useApi, but a failed request becomes a real 404/500 page. */
export async function useContent(path, options) {
  const { data, error } = await useApi(path, options);
  if (error.value) throw createError({ statusCode: error.value.statusCode || error.value.status || 500, statusMessage: 'Unavailable' });
  return data;
}

/** A page's words from the CMS. A missing or unpublished page falls back to the given details instead of a 404. */
export async function usePage(slug, fallback = {}) {
  const { data } = await useApi(`/api/public/pages/${slug}`);
  return computed(() => ({ ...fallback, ...(data.value || {}) }));
}

/** Business details, services and locations shared by every page. Loaded once, before the app starts. */
const siteState = { data: ref(null), at: 0 };
/** The same details for the app shell, which cannot wait: main.js loads them before the app starts. */
export const siteData = siteState.data;
export async function loadSite() {
  siteState.data.value = asSite(fixUploads(await $fetch('/api/public/site')));
  siteState.at = Date.now();
}
export async function useSite() {
  if (!siteState.data.value) await loadSite().catch(() => { siteState.data.value = asSite(null); siteState.at = Date.now(); });
  // A refresh that fails keeps the details already loaded, instead of turning the page into an error page.
  else if (Date.now() - siteState.at > 120000) await loadSite().catch(() => { siteState.at = Date.now() - 90000; });
  return { data: siteState.data };
}

export function whatsappLink(number, message) {
  return `https://wa.me/${String(number || '').replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
}

import { API_BASE, assetUrl } from './nuxt-compat.js';

const fixUploads = (v) => {
  if (!API_BASE) return v;
  if (typeof v === 'string') return v.startsWith('/uploads/') ? `${API_BASE}${v}` : v;
  if (Array.isArray(v)) return v.map(fixUploads);
  if (v && typeof v === 'object') { for (const k of Object.keys(v)) v[k] = fixUploads(v[k]); }
  return v;
};

const asSite = (v) => {
  const s = v && typeof v === 'object' ? v : {};
  return {
    services: [], locations: [], industries: [], designs: [],
    navigation: { header: [], footer: [], cta: { label: 'Get a quote', to: '/get-a-quote' } },
    branding: { footerText: '', announcement: {} },
    counts: {}, socials: {}, theme: {},
    ...s,
    navigation: { header: [], footer: [], cta: { label: 'Get a quote', to: '/get-a-quote' }, ...(s.navigation || {}) },
    branding: { footerText: '', announcement: {}, ...(s.branding || {}) },
  };
};
// 640 to 2560 wide, so wide and high-density screens get a sharp photo. Older photos without the larger sizes are
// answered with their largest copy by the server. Keep in step with imageSet in serve/server.js.
export const imageSet = (src) => {
  if (!src?.endsWith('-1280.webp')) return undefined;
  const u = assetUrl(src);
  return [640, 1280, 1920, 2560].map((w) => `${u.replace('-1280.webp', `-${w}.webp`)} ${w}w`).join(', ');
};

export const formatDate = (value) => (value
  ? new Intl.DateTimeFormat('en-KE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Nairobi' })
    .format(new Date(value))
  : '');

export const money = (value) => `KES ${Number(value).toLocaleString('en-KE')}`;

/** Public API fetch. Resolves to { data, error } with refs, like a small useFetch. */
export async function useApi(path, options = {}) {
  const data = ref(null);
  const error = ref(null);
  const load = async () => {
    // A dropped connection or a 5xx (the API restarting, a deploy) is tried again twice before it counts as an error.
    for (let attempt = 0; ; attempt++) {
      try { data.value = await $fetch(path, { ...options, query: toValue(options.query) }); error.value = null; return; } catch (e) {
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

/** Business details, services and locations shared by every page. Loaded once, before the app starts. */
const siteState = { data: ref(null), at: 0 };
/** The same details for the app shell, which cannot wait: main.js loads them before the app starts. */
export const siteData = siteState.data;
export async function loadSite() {
  siteState.data.value = await $fetch('/api/public/site');
  siteState.at = Date.now();
}
export async function useSite() {
  if (!siteState.data.value) await loadSite();
  // A refresh that fails keeps the details already loaded, instead of turning the page into an error page.
  else if (Date.now() - siteState.at > 120000) await loadSite().catch(() => { siteState.at = Date.now() - 90000; });
  return { data: siteState.data };
}

export function whatsappLink(number, message) {
  return `https://wa.me/${String(number || '').replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
}

// 640 to 2560 wide, so wide and high-density screens get a sharp photo. Older photos without the larger sizes are
// answered with their largest copy by the server. Keep in step with imageSet in serve/server.js.
export const imageSet = (src) => (src?.endsWith('-1280.webp')
  ? [640, 1280, 1920, 2560].map((w) => `${src.replace('-1280.webp', `-${w}.webp`)} ${w}w`).join(', ')
  : undefined);

export const formatDate = (value) => (value
  ? new Intl.DateTimeFormat('en-KE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Nairobi' })
    .format(new Date(value))
  : '');

export const money = (value) => `KES ${Number(value).toLocaleString('en-KE')}`;

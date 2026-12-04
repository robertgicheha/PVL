export const CONSENT_VERSION = '1';

/** Cookie consent (Kenya DPA 2019): nothing optional loads until the visitor opts in. */
export function useConsent() {
  const cookie = useCookie('pv_consent', { maxAge: 60 * 60 * 24 * 180, sameSite: 'lax' });
  const settingsOpen = useState('consent-open', () => false);

  async function save(choice) {
    const visitorId = cookie.value?.id || crypto.randomUUID();
    const withdrawn = ['analytics', 'marketing', 'functional'].some((k) => cookie.value?.[k] && !choice[k]);
    cookie.value = { ...choice, id: visitorId, version: CONSENT_VERSION };
    settingsOpen.value = false;
    await $fetch('/api/consent', {
      method: 'POST', headers: { 'x-requested-with': 'pawil' },
      body: { ...choice, visitorId, version: CONSENT_VERSION },
    }).catch(() => {});
    // Scripts that already ran cannot be unloaded, so reload after a withdrawal.
    if (withdrawn) window.location.reload();
  }

  const decided = computed(() => cookie.value?.version === CONSENT_VERSION);
  return { consent: cookie, decided, settingsOpen, save };
}

/** Where an enquiry came from: first referrer and UTM tags of this visit, kept only for the tab. */
export function visitInfo() {
  if (!import.meta.client) return {};
  let info;
  try { info = JSON.parse(sessionStorage.getItem('pv_visit') || 'null'); } catch { info = null; }
  if (!info) {
    const params = new URLSearchParams(location.search);
    const utm = Object.fromEntries([...params].filter(([k]) => k.startsWith('utm_')));
    let source = 'direct';
    try {
      const host = new URL(document.referrer).hostname;
      if (host !== location.hostname) source = host.replace(/^www\./, '');
    } catch { /* no referrer */ }
    info = { utm, source: utm.utm_source || source, referrer: document.referrer };
    try { sessionStorage.setItem('pv_visit', JSON.stringify(info)); } catch { /* storage blocked */ }
  }
  const device = window.innerWidth < 640 ? 'mobile' : window.innerWidth < 1024 ? 'tablet' : 'desktop';
  return { ...info, device, page: location.pathname };
}

export function dataLayer(event, data = {}) {
  window.dataLayer?.push({ event, ...data });
}

/** Records the enquiry or contact click in our database and, with consent, in GA4 through GTM. */
export function trackClick(type) {
  const info = visitInfo();
  dataLayer(type, { page_path: info.page });
  $fetch('/api/track', { method: 'POST', headers: { 'x-requested-with': 'pawil' }, body: { type, ...info } }).catch(() => {});
}

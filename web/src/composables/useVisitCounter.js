// The website's own visit counter (Dashboard > Website Metrics). No cookie and nothing personal: the path, where the
// visitor came from, and whether this browser has been here before (a flag kept in this browser only).
const STAFF = /^\/(admin|pvl|newsletter)(\/|$)/;
let firstLoad = true;

const allowed = () => typeof window !== 'undefined' && navigator.doNotTrack !== '1' && !navigator.webdriver;

/** Counts one page view. Also called when continuous reading moves on to the next article. */
export function sendView(path) {
  if (!allowed() || STAFF.test(path)) return;
  let first = false;
  try { first = !localStorage.getItem('pv-seen'); localStorage.setItem('pv-seen', '1'); } catch { /* private mode */ }
  const body = JSON.stringify({
    path, ref: firstLoad ? document.referrer : '', first,
    utm: new URLSearchParams(location.search).get('utm_source') || '',
  });
  firstLoad = false;
  const sent = navigator.sendBeacon?.('/api/public/view', new Blob([body], { type: 'application/json' }));
  if (!sent) fetch('/api/public/view', { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true }).catch(() => {});
}

export function trackViews(router) {
  if (!allowed()) return;
  router.afterEach((to, from) => {
    if (to.path === from.path && from.matched.length) return; // only the query or the #section changed
    sendView(to.path);
  });
}

import { API_BASE } from './nuxt-compat.js';
import { toast } from './useToast.js';
export const useAdminUser = () => useState('admin-user', () => null);

let refreshing = null;
/** One refresh at a time: refresh tokens are single use. */
export function refreshSession() {
  refreshing ||= $fetch('/api/auth/refresh', { method: 'POST', headers: { 'x-requested-with': 'pawil' } })
    .finally(() => { refreshing = null; });
  // Other tabs share the cookie, so a lock stops them presenting the same token twice.
  return refreshing;
}

// Every change made in the dashboard answers with a toast: "Saved" and so on, or what went wrong.
const done = { POST: 'Done', PUT: 'Saved', PATCH: 'Saved', DELETE: 'Deleted' };
export async function adminFetch(url, { silent, ...options } = {}) {
  const method = String(options.method || 'GET').toUpperCase();
  const quiet = silent || method === 'GET' || url.startsWith('/api/auth/logout');
  try {
    const result = await request(url, options);
    if (!quiet) toast.success(done[method] || 'Done', { generic: true });
    return result;
  } catch (error) {
    if (!quiet && error.status !== 401) toast.error(errorText(error));
    throw error;
  }
}

/** Downloads a file from the dashboard. The sign-in is renewed first, because a download cannot renew it itself. */
export async function adminDownload(url) {
  try {
    await request('/api/auth/me', {});
    const href = typeof url === 'string' && API_BASE && url.startsWith('/api') ? `${API_BASE}${url}` : url;
    const response = await fetch(href, { credentials: 'include' });
    if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || 'The file could not be downloaded');
    const name = /filename="?([^";]+)"?/i.exec(response.headers.get('content-disposition') || '')?.[1] || url.split('?')[0].split('/').pop();
    saveFile(await response.blob(), decodeURIComponent(name));
  } catch (error) { toast.error(error.data?.error || error.message || 'The file could not be downloaded'); }
}
export function saveFile(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 4000);
  toast.success(`Downloaded ${name}`);
}

async function request(url, options) {
  const send = () => $fetch(url, { ...options, headers: { 'x-requested-with': 'pawil', ...options.headers } });
  try {
    return await send();
  } catch (error) {
    if (error.status !== 401) throw error;
    try {
      const renew = async () => {
        // Another tab may already have renewed the session.
        try { return await $fetch('/api/auth/me'); } catch { return refreshSession(); }
      };
      await (navigator.locks ? navigator.locks.request('pv-refresh', renew) : renew());
    } catch {
      useAdminUser().value = null;
      await navigateTo('/pvl');
      throw error;
    }
    return send();
  }
}

export const errorText = (error) => {
  const fields = Object.values(error.data?.fields || {});
  return [error.data?.error || 'Something went wrong', ...fields].join(' — ');
};

/** Loads data for a dashboard screen with a visible error and a reload function. */
export function useAdminData(url, initial = null) {
  const data = ref(initial);
  const error = ref('');
  const load = async () => {
    try {
      data.value = await adminFetch(toValue(url));
      error.value = '';
    } catch (e) {
      error.value = errorText(e);
    }
  };
  onMounted(load);
  return { data, error, load };
}

export const dateTime = (value) => (value
  ? new Date(value).toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Nairobi' })
  : '—');

/** datetime-local inputs work in Nairobi time (UTC+3); the API stores UTC. */
export const toEatInput = (value) => (value ? new Date(new Date(value).getTime() + 3 * 3600000).toISOString().slice(0, 16) : '');
export const fromEatInput = (value) => (value ? new Date(`${value}:00+03:00`).toISOString() : '');

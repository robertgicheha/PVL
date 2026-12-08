// Dashboard notifications, shared by the bell in the header, the sidebar count and Dashboard › Notifications.
// The dashboard asks the API every 20 seconds (and when the tab comes back into view); anything new is shown as a
// toast for 5 seconds. The notifications themselves are made by the API (api/src/services/alerts.js).
import { onBeforeUnmount, onMounted, reactive } from 'vue';
import { adminFetch } from './useAdmin.js';
import { toast } from './useToast.js';

const state = reactive({ items: [], unread: 0, latest: 0, ready: false });
let timer = null;
let users = 0;
let busy = false;

async function poll() {
  if (busy) return;
  busy = true;
  try {
    const first = !state.ready;
    const data = await adminFetch(`/api/admin/alerts/poll?after=${first ? 0 : state.latest}`, { silent: true });
    if (first) state.items = data.items;
    else if (data.items.length) {
      state.items = [...data.items, ...state.items.filter((i) => !data.items.some((n) => n.id === i.id))].slice(0, 8);
      // Toasts for what arrived since the last look (the three newest, so a burst does not fill the screen).
      for (const item of data.items.slice(0, 3).reverse()) toast.notice({ title: item.title, text: item.body, to: `/admin/notifications/${item.id}`, icon: item.icon });
    }
    state.unread = data.unread;
    state.latest = Math.max(state.latest, data.latest);
    state.ready = true;
  } catch { /* signed out or offline: try again next time */ } finally { busy = false; }
}

const onVisible = () => { if (document.visibilityState === 'visible') poll(); };

/** Starts polling while at least one component uses it. */
export function useAlerts() {
  onMounted(() => {
    if (users++ === 0) {
      poll();
      timer = setInterval(() => { if (document.visibilityState === 'visible') poll(); }, 20000);
      document.addEventListener('visibilitychange', onVisible);
    }
  });
  onBeforeUnmount(() => {
    if (--users === 0) { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); }
  });
  return { alerts: state, refresh: poll, markRead, markAll, remove };
}

/** Read (true) or unread (false), one notification. */
export async function markRead(id, read = true) {
  const { unread } = await adminFetch(`/api/admin/alerts/${id}/read`, { method: 'POST', body: { read }, silent: true });
  state.unread = unread;
  const item = state.items.find((i) => i.id === id);
  if (item) item.read = read;
}

/** Everything read (true) or unread (false). */
export async function markAll(read = true) {
  const { unread } = await adminFetch('/api/admin/alerts/read-all', { method: 'POST', body: { read }, silent: true });
  state.unread = unread;
  state.items.forEach((i) => { i.read = read; });
}

export async function remove(id) {
  const { unread } = await adminFetch(`/api/admin/alerts/${id}`, { method: 'DELETE', silent: true });
  state.unread = unread;
  state.items = state.items.filter((i) => i.id !== id);
}

/** Keeps the bell in step after a page changes notifications itself. */
export const setUnread = (n) => { state.unread = n; };
export const syncItem = (id, read) => { const item = state.items.find((i) => i.id === id); if (item) item.read = read; };

/** "5m ago", "3h ago", "2d ago", then the date. */
export function timeAgo(value) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(value)) / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.round(minutes / 60)}h ago`;
  if (minutes < 10080) return `${Math.round(minutes / 1440)}d ago`;
  return new Date(value).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' });
}

// Success and error messages shown at the top right (components/Toaster.vue), on the website and in the dashboard.
const toasts = reactive([]);
let next = 0;

function remove(id) {
  const i = toasts.findIndex((t) => t.id === id);
  if (i >= 0) toasts.splice(i, 1);
}

/** `generic` marks a plain "Saved" added automatically; a page's own wording replaces it. */
function push(type, text, { generic = false } = {}) {
  const message = String(text || '').trim();
  if (!message) return;
  const now = Date.now();
  if (toasts.some((t) => t.type === type && t.text === message && now - t.at < 2500)) return;
  if (type === 'success') {
    const recent = toasts.filter((t) => t.type === 'success' && now - t.at < 4000);
    if (generic && recent.length) return;
    if (!generic) recent.filter((t) => t.generic).forEach((t) => remove(t.id));
  }
  const id = ++next;
  toasts.push({ id, type, text: message, at: now, generic });
  if (toasts.length > 4) toasts.shift();
  setTimeout(() => remove(id), type === 'error' ? 8000 : 4500);
}

/** A dashboard notification shown as a toast for 5 seconds: { title, text, to, icon }. Clicking it opens `to`. */
function notice({ title, text = '', to = '', icon = 'bell' }) {
  const id = ++next;
  toasts.push({ id, type: 'notice', title, text, to, icon, at: Date.now() });
  if (toasts.length > 4) toasts.shift();
  setTimeout(() => remove(id), 5000);
}

export const toast = {
  success: (text, options) => push('success', text, options),
  error: (text) => push('error', text),
  notice,
};
export const useToasts = () => ({ toasts, remove });

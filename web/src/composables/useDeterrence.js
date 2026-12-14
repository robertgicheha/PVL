// Discourages saving, printing or copying the documents shown on the page. No lock is perfect, so this is a
// deterrent only: it stops the common "save" and "print" shortcuts and the right-click menu on an element marked
// data-readonly, and shows a short notice that the document is for viewing. Browsing and screen readers are left
// untouched; the documents are always read on the page, never offered as a download.
import { onBeforeUnmount, onMounted } from 'vue';
import { toast } from './useToast.js';

export function useDeterrence(message = 'This document is for viewing only. Contact us if you need a copy.') {
  let last = 0;
  function warn() {
    const now = Date.now();
    if (now - last < 4000) return;
    last = now;
    toast.notice({ title: 'Read-only document', text: message, icon: 'shield' });
  }
  function onKey(event) {
    if (!(event.ctrlKey || event.metaKey)) return;
    const key = String(event.key || '').toLowerCase();
    if (key === 's' || key === 'p') { event.preventDefault(); warn(); }
  }
  function onContext(event) {
    if (!event.target?.closest?.('[data-readonly]')) return;
    event.preventDefault();
    warn();
  }
  onMounted(() => {
    window.addEventListener('keydown', onKey);
    document.addEventListener('contextmenu', onContext);
  });
  onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKey);
    document.removeEventListener('contextmenu', onContext);
  });
}

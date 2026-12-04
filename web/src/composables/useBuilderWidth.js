// The editor's width, remembered in this browser.
export function useBuilderWidth() {
  const width = ref((() => { try { return Number(localStorage.getItem('pv_builder_width')) || 100; } catch { return 100; } })());
  watch(width, (value) => { try { localStorage.setItem('pv_builder_width', String(value)); } catch { /* storage blocked */ } });
  return width;
}

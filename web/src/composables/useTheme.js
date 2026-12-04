/** Light or dark theme. Light is the default; the visitor's choice is remembered in this browser. */
export function useTheme() {
  const dark = useState('theme-dark', () => document.documentElement.classList.contains('dark'));
  function toggle() {
    dark.value = !dark.value;
    document.documentElement.classList.toggle('dark', dark.value);
    try { localStorage.setItem('pv_theme', dark.value ? 'dark' : 'light'); } catch { /* storage blocked */ }
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark.value ? '#061c2e' : '#0b72b3');
  }
  return { dark, toggle };
}

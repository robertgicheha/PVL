// The card layout of the dashboard: 4×4, 5×5, 6×6 (the default) or 8×8. N cards across and N rows to a page.
export const DENSITIES = [4, 5, 6, 8];
const KEY = 'pv_admin_density';

export function useDensity() {
  const density = useState('admin-density', () => {
    try { const saved = Number(localStorage.getItem(KEY)); if (DENSITIES.includes(saved)) return saved; } catch { /* storage blocked */ }
    return 6;
  });
  function setDensity(value) {
    density.value = value;
    try { localStorage.setItem(KEY, String(value)); } catch { /* storage blocked */ }
  }
  return { density, setDensity };
}

// Brand colours from Dashboard > Settings > Brand colours. Three official colours (blue, white, grey) are turned into
// every shade the website uses, and written as CSS variables on the page, so no rebuild is needed after a change.
// Blue text on white needs a darker blue to be readable (WCAG AA 4.5:1): that shade is worked out here.

export const BRAND_DEFAULTS = {
  primary: '#05A7E8', secondary: '#4E4F50', light: '#F0F4F4',
  buttonBg: '#05A7E8', buttonText: '#FFFFFF', buttonHover: '', buttonRadius: 6,
  linkColor: '', darkBand: '', headingColor: '',
};

const rgb = (hex) => { const n = Number.parseInt(String(hex).replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const hex = (c) => `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
/** Mixes a towards b: t = 0 gives a, t = 1 gives b. */
export const mix = (a, b, t) => { const x = rgb(a); const y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
export function luminance(colour) {
  return rgb(colour).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; })
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
}
export const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** The colour itself if it is readable on the background, otherwise the nearest darker shade that is. */
export function readable(colour, background = '#ffffff', ratio = 4.5) {
  for (let t = 0; t <= 1; t += 0.02) { const c = mix(colour, '#000000', t); if (contrast(c, background) >= ratio) return c; }
  return '#000000';
}
export const bestText = (background) => (contrast('#ffffff', background) >= contrast('#111111', background) ? '#FFFFFF' : '#111111');

/** Every CSS variable, from the saved brand settings. */
export function brandVariables(input = {}) {
  const t = { ...BRAND_DEFAULTS, ...Object.fromEntries(Object.entries(input || {}).filter(([, v]) => v !== '' && v != null)) };
  const p = t.primary;
  const grey = t.secondary;
  // Readable on white, on the light grey bands and on the pale blue panels (--color-mist).
  const text = t.linkColor || readable(p, mix(t.light, p, 0.08));
  // Light button text on a bright button: the nearest darker shade of the button colour that is readable (4.5:1).
  const fill = luminance(t.buttonText) > luminance(t.buttonBg) ? readable(t.buttonBg, t.buttonText) : t.buttonBg;
  const btnHover = t.buttonHover || mix(fill, '#000000', 0.14);
  // The coloured bands (hero, dark sections, footer). Light mode: deep shades of the theme blue (or the chosen dark
  // band colour). Dark mode: the brand grey (theme.css switches to the -grey variables).
  const blue = t.darkBand
    ? { deep: mix(t.darkBand, '#000000', 0.22), band: t.darkBand, card: mix(t.darkBand, '#ffffff', 0.07), n950: mix(t.darkBand, '#000000', 0.3), n800: mix(t.darkBand, '#ffffff', 0.08), n700: mix(t.darkBand, '#ffffff', 0.16) }
    : { deep: mix(fill, '#000000', 0.42), band: mix(fill, '#000000', 0.3), card: mix(fill, '#000000', 0.25), n950: mix(fill, '#000000', 0.5), n800: mix(fill, '#000000', 0.25), n700: mix(fill, '#000000', 0.1) };
  const greys = { deep: mix(grey, '#000000', 0.22), band: grey, card: mix(grey, '#ffffff', 0.07), n950: mix(grey, '#000000', 0.3), n800: mix(grey, '#ffffff', 0.08), n700: mix(grey, '#ffffff', 0.16) };
  // Brand-blue text on a band: the brand colour lightened until it reads on the band's cards.
  const inkOn = (card) => { let c = p; for (let k = 0; k <= 1 && contrast(c, card) < 4.5; k += 0.05) c = mix(p, '#ffffff', k); return c; };
  const ink = t.headingColor || mix(grey, '#000000', 0.55);
  return {
    '--color-brand-50': mix(p, '#ffffff', 0.92), '--color-brand-100': mix(p, '#ffffff', 0.84), '--color-brand-200': mix(p, '#ffffff', 0.66),
    '--color-brand-300': mix(p, '#ffffff', 0.45), '--color-brand-500': p, '--color-brand-700': text,
    '--color-brand-800': mix(text, '#000000', 0.16), '--color-brand-900': mix(text, '#000000', 0.32),
    '--color-primary': text, '--color-primary-hover': mix(text, '#000000', 0.16), '--color-primary-on-dark': mix(p, '#ffffff', 0.35),
    '--color-navy-950': blue.n950, '--color-navy-900': blue.band, '--color-navy-800': blue.n800, '--color-navy-700': blue.n700,
    '--navy-grey-950': greys.n950, '--navy-grey-900': greys.band, '--navy-grey-800': greys.n800, '--navy-grey-700': greys.n700,
    '--color-steel-50': mix(grey, '#ffffff', 0.94), '--color-steel-100': mix(grey, '#ffffff', 0.86), '--color-steel-200': mix(grey, '#ffffff', 0.72),
    '--color-steel-300': mix(grey, '#ffffff', 0.55), '--color-steel-500': mix(grey, '#ffffff', 0.25), '--color-steel-600': mix(grey, '#ffffff', 0.1),
    '--color-steel-700': grey, '--color-steel-800': mix(grey, '#000000', 0.25), '--color-steel-900': mix(grey, '#000000', 0.45),
    '--color-ink': ink, '--color-foreground': ink, '--color-ink-soft': grey, '--color-muted-foreground': grey,
    '--color-mist': mix(t.light, p, 0.05), '--color-muted': t.light, '--color-line': mix(t.light, grey, 0.14), '--color-border': mix(t.light, grey, 0.14),
    '--color-blue-50': mix(p, '#ffffff', 0.9), '--color-blue-100': mix(p, '#ffffff', 0.8),
    '--brand-light': t.light, '--brand-blue': p, '--brand-grey': grey, '--brand-ink-dark': inkOn(blue.card), '--brand-ink-dark-grey': inkOn(greys.card),
    '--st-deep': blue.deep, '--st-navy': blue.band, '--st-card': blue.card, '--st-button': fill,
    '--st-grey-deep': greys.deep, '--st-grey-navy': greys.band, '--st-grey-card': greys.card,
    '--btn-bg': fill, '--btn-fg': t.buttonText, '--btn-hover': btnHover, '--btn-radius': `${Number(t.buttonRadius) || 0}px`,
  };
}

export function applyBrand(theme, element = typeof document === 'undefined' ? null : document.documentElement) {
  if (!element) return;
  for (const [name, value] of Object.entries(brandVariables(theme))) element.style.setProperty(name, value);
}

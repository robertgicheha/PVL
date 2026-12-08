// Reads and validates the dashboard-edited configuration for the home page, menus and branding.
import { getSetting } from '../db.js';
import { clip, HttpError } from './util.js';
import { BANNER_PAGES, BRANDING, HOME_SECTIONS, MAINTENANCE, NAVIGATION, SECTION_TYPES } from './homeDefaults.js';

const link = (value, what) => {
  const v = clip(value, 300);
  if (v && !/^(\/(?![/\\])[^\s]*|https:\/\/[^\s]+|tel:[\d+]+|mailto:[^\s]+)$/.test(v)) {
    throw new HttpError(400, `${what}: use a path such as /about or a full https:// address`);
  }
  return v;
};

/** Saved sections first, in the saved order; sections added to the code later appear at the end. */
export async function getHomeSections() {
  const saved = await getSetting('home_sections', null);
  if (!Array.isArray(saved)) return HOME_SECTIONS.map((s) => ({ ...s }));
  const known = new Set(saved.map((s) => s.id));
  const merged = saved.filter((s) => SECTION_TYPES[s.type]).map((s) => ({ ...HOME_SECTIONS.find((d) => d.id === s.id) || {}, ...s }));
  for (const d of HOME_SECTIONS) if (!known.has(d.id)) merged.push({ ...d, enabled: false });
  return merged;
}

const image = (value, what) => {
  const v = clip(value, 300);
  if (v && !v.startsWith('/uploads/') && !v.startsWith('/brand/')) throw new HttpError(400, `${what}: choose an image from the media library`);
  return v;
};

export function cleanHomeSections(input) {
  if (!Array.isArray(input)) throw new HttpError(400, 'Sections must be a list');
  const seen = new Set();
  return input.slice(0, 40).map((s) => {
    const type = SECTION_TYPES[s?.type] ? s.type : null;
    if (!type) return null;
    let id = clip(s.id, 40).replace(/[^a-z0-9-]/gi, '') || type;
    while (seen.has(id)) id = `${id}-2`;
    seen.add(id);
    return {
      id, type, enabled: Boolean(s.enabled),
      eyebrow: clip(s.eyebrow, 80), title: clip(s.title, 160), text: clip(s.text, 400), badge: clip(s.badge, 80),
      button_label: clip(s.button_label, 60), button_url: link(s.button_url, `${SECTION_TYPES[type].label} button`),
      image: image(s.image, SECTION_TYPES[type].label),
      count: Math.min(12, Math.max(0, Number(s.count) || 0)),
    };
  }).filter(Boolean);
}

export async function getNavigation() {
  const saved = await getSetting('navigation', null);
  return saved && Array.isArray(saved.header) ? { ...NAVIGATION, ...saved } : NAVIGATION;
}

export function cleanNavigation(input) {
  const item = (x, what) => ({ label: clip(x?.label, 40), to: link(x?.to, what) });
  const header = (Array.isArray(input?.header) ? input.header : []).slice(0, 10).map((h) => {
    const kind = ['link', 'services', 'menu'].includes(h?.kind) ? h.kind : 'link';
    const base = item(h, `Menu "${clip(h?.label, 40)}"`);
    if (!base.label) throw new HttpError(400, 'Every menu item needs a label');
    return { ...base, kind, children: kind === 'menu' ? (Array.isArray(h.children) ? h.children : []).slice(0, 14).map((c) => item(c, `Menu "${base.label}" link`)).filter((c) => c.label && c.to) : [] };
  });
  if (!header.length) throw new HttpError(400, 'The main menu needs at least one item');
  const footer = (Array.isArray(input?.footer) ? input.footer : []).slice(0, 20).map((f) => item(f, 'Footer link')).filter((f) => f.label && f.to);
  const cta = item(input?.cta, 'Menu button');
  return { header, footer, cta: cta.label && cta.to ? cta : NAVIGATION.cta };
}

export async function getBranding() {
  return { ...BRANDING, ...((await getSetting('branding', {})) || {}), announcement: { ...BRANDING.announcement, ...(((await getSetting('branding', {})) || {}).announcement || {}) } };
}

export function cleanBranding(input) {
  const a = input?.announcement || {};
  return {
    footerText: clip(input?.footerText, 400),
    announcement: { enabled: Boolean(a.enabled), text: clip(a.text, 160), link: link(a.link, 'Announcement link'), label: clip(a.label, 40) },
  };
}

// Official brand colours: blue #05A7E8, white #F0F4F4, grey #4E4F50. Every colour on the website is worked out from these.
export const THEME = {
  primary: '#05A7E8', secondary: '#4E4F50', light: '#F0F4F4',
  buttonBg: '#05A7E8', buttonText: '#FFFFFF', buttonHover: '', buttonRadius: 6,
  linkColor: '', darkBand: '', headingColor: '',
};

export async function getTheme() {
  return { ...THEME, ...((await getSetting('theme', {})) || {}) };
}

export function cleanTheme(input = {}) {
  const colour = (key, optional) => {
    const v = clip(input[key], 7).trim();
    if (!v && optional) return '';
    if (!/^#[0-9a-f]{6}$/i.test(v)) throw new HttpError(400, `${key}: use a colour such as #05A7E8`);
    return v.toUpperCase();
  };
  return {
    primary: colour('primary'), secondary: colour('secondary'), light: colour('light'),
    buttonBg: colour('buttonBg'), buttonText: colour('buttonText'), buttonHover: colour('buttonHover', true),
    buttonRadius: Math.min(30, Math.max(0, Math.round(Number(input.buttonRadius) || 0))),
    linkColor: colour('linkColor', true), darkBand: colour('darkBand', true), headingColor: colour('headingColor', true),
  };
}

export async function getMaintenance() {
  return { ...MAINTENANCE, ...((await getSetting('maintenance', {})) || {}) };
}

export async function getBanners() {
  return (await getSetting('page_banners', {})) || {};
}

/** Only known page paths are kept, and images must be files uploaded to this site. */
export function cleanBanners(input) {
  const out = {};
  for (const [path] of BANNER_PAGES) {
    const b = input?.[path];
    if (!b) continue;
    const image = clip(b.image, 300);
    if (image && !image.startsWith('/uploads/') && !image.startsWith('/brand/')) throw new HttpError(400, `Banner for ${path}: choose an image from the media library`);
    const alt = clip(b.alt, 300);
    if (image && !alt) throw new HttpError(400, `Banner for ${path}: describe the image (alt text)`);
    out[path] = { image, alt, eyebrow: clip(b.eyebrow, 60) };
  }
  return out;
}

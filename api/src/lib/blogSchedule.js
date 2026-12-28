// Date maths and text helpers for the automated blog poster. Pure functions, covered by unit tests.

export const SCHEDULE_DEFAULTS = {
  enabled: true,
  mode: 'review', // review: saved as a draft until staff approve; auto: written ahead and scheduled
  startDate: '', // YYYY-MM-DD, the first month of the plan
  months: 12,
  weeks: [1, 3], // 1st and 3rd Monday of each month
  days: [1, 4], // Monday and Thursday (1 = Monday ... 7 = Sunday)
  hour: 9, // East Africa Time
  leadDays: 3, // write and schedule this many days before the slot
};

const EAT = 3 * 3600000; // Kenya is UTC+3 all year

/**
 * Every publishing slot for the plan, as UTC Dates.
 * "Week 1" is the week of the month's first Monday, "week 3" the week of the third Monday.
 * Each day listed (Monday, Thursday) is counted from that week's Monday.
 */
export function computeSlots(settings) {
  const s = { ...SCHEDULE_DEFAULTS, ...settings };
  const [year, month] = String(s.startDate).split('-').map(Number);
  if (!year || !month) return [];
  const slots = [];
  for (let i = 0; i < Number(s.months); i += 1) {
    const y = year + Math.floor((month - 1 + i) / 12);
    const m = (month - 1 + i) % 12; // 0-based
    const first = new Date(Date.UTC(y, m, 1));
    const toMonday = (8 - (first.getUTCDay() || 7)) % 7; // days from the 1st to the first Monday
    for (const week of [...s.weeks].sort((a, b) => a - b)) {
      const monday = new Date(Date.UTC(y, m, 1 + toMonday + (week - 1) * 7));
      if (monday.getUTCMonth() !== m) continue; // that month has no such Monday
      for (const day of [...s.days].sort((a, b) => a - b)) {
        slots.push(new Date(monday.getTime() + (day - 1) * 86400000 + Number(s.hour) * 3600000 - EAT));
      }
    }
  }
  return slots.sort((a, b) => a - b);
}

/** A short SEO title of at most 60 characters. */
export function seoTitle(title) {
  const clean = String(title).trim();
  if (clean.length <= 60) return clean;
  const head = clean.split(/\s*[:–—|]\s*/)[0];
  if (head.length >= 25 && head.length <= 60) return head;
  return `${clean.slice(0, 58).replace(/\s+\S*$/, '')}…`;
}

export const wordCount = (html) => String(html).replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Adds internal links without touching existing links or headings: for each target the first
 * plain-text mention of one of its phrases becomes a link. Stops after `max` new links.
 * targets: [{ url, phrases: [...] }]
 */
export function addInternalLinks(html, targets, { max = 5 } = {}) {
  const used = new Set([...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]));
  let added = 0;
  let blocked = 0; // depth inside links and headings
  const linked = new Set();
  const out = html.split(/(<[^>]+>)/).map((part) => {
    if (part.startsWith('<')) {
      if (/^<(a|h[1-6])[\s>]/i.test(part)) blocked += 1;
      else if (/^<\/(a|h[1-6])>/i.test(part)) blocked = Math.max(0, blocked - 1);
      return part;
    }
    if (blocked || added >= max || !part.trim()) return part;
    let text = part;
    for (const target of targets) {
      if (added >= max) break;
      if (used.has(target.url) || linked.has(target.url)) continue;
      for (const phrase of target.phrases) {
        const re = new RegExp(`(^|[^\\w>/-])(${escapeRe(phrase)})(?![\\w-])`, 'i');
        if (!re.test(text)) continue;
        text = text.replace(re, (all, pre, word) => `${pre}<a href="${target.url}">${word}</a>`);
        linked.add(target.url);
        added += 1;
        break;
      }
    }
    return text;
  });
  return { html: out.join(''), added };
}

/** Counts links that stay on the site. */
export const internalLinkCount = (html) => [...String(html).matchAll(/href="\/[^"#]*"/g)].length;

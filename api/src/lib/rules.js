// Pure business rules, kept free of database access so they can be unit tested.

/** Visit slots are on the hour, East Africa Time. Sunday is closed; Saturday is a half day. */
export const SLOT_HOURS = { weekday: [9, 10, 11, 12, 14, 15, 16], saturday: [9, 10, 11, 12] };
const EAT_OFFSET_MS = 3 * 3600 * 1000;

/** Returns UTC Dates for a "YYYY-MM-DD" Nairobi date, from 24 hours to 60 days ahead. */
export function slotsForDate(day, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return [];
  const midnight = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(midnight.getTime()) || midnight.toISOString().slice(0, 10) !== day) return [];
  const weekday = midnight.getUTCDay();
  if (weekday === 0) return [];
  const hours = weekday === 6 ? SLOT_HOURS.saturday : SLOT_HOURS.weekday;
  return hours
    .map((hour) => new Date(midnight.getTime() + hour * 3600 * 1000 - EAT_OFFSET_MS))
    .filter((slot) => slot - now >= 24 * 3600 * 1000 && slot - now <= 60 * 86400 * 1000);
}

/**
 * Indicative construction budget: floor area x rate per m2, shown as a range.
 * Rates come from admin settings; nothing here is a price list.
 */
export function estimate({ area, type, finish }, rates) {
  const size = Number(area);
  if (!Number.isFinite(size) || size < 20 || size > 5000) return null;
  const rate = Number(rates?.perSquareMetre?.[finish]);
  const factor = Number(rates?.typeFactor?.[type]);
  if (!rate || !factor) return null;
  const base = size * rate * factor;
  const spread = Number(rates.spreadPercent ?? 10) / 100;
  const round = (value) => Math.round(value / 10000) * 10000;
  return { low: round(base * (1 - spread)), high: round(base * (1 + spread)), currency: 'KES' };
}

export const LEAD_STAGES = ['new', 'contacted', 'quoted', 'won', 'lost'];

export const AI_BOTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User',
  'Claude-SearchBot', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'CCBot'];

export function aiEngineFromReferrer(referrer) {
  let host;
  try { host = new URL(referrer).hostname.replace(/^www\./, ''); } catch { return null; }
  return {
    'chatgpt.com': 'ChatGPT', 'chat.openai.com': 'ChatGPT', 'perplexity.ai': 'Perplexity',
    'gemini.google.com': 'Gemini', 'claude.ai': 'Claude', 'copilot.microsoft.com': 'Copilot',
  }[host] || null;
}

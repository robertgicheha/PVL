// "Write with AI" for campaigns, automations and chat replies. The key and model are set in
// Settings > AI. Only the text staff type (plus, for reply suggestions, the recent chat) is sent.
import { config } from '../config.js';
import { HttpError, cleanBuilderHtml, clip } from '../lib/util.js';
import { getGroup } from './runtime.js';

const KINDS = {
  email: 'Write a marketing or customer email for Pawil Ventures Limited, a construction and waterproofing company in Kitengela, Kenya. Return ONLY JSON: {"subject": string (max 60 chars), "preheader": string (max 100 chars), "body": string of simple HTML using only <p>, <h2>, <ul>, <li>, <strong>, <a>; no inline styles}. Use {{first_name}} for the greeting. End with a clear single call to action in the body.',
  whatsapp: 'Write a short WhatsApp message (under 600 characters) for Pawil Ventures Limited. Plain text, friendly, one clear next step, at most two emoji. Use {{first_name}} for the name. Return ONLY JSON: {"text": string}.',
  topics: 'Suggest blog topics for Pawil Ventures Limited (construction, renovation, interior design, waterproofing, land and project management in Kenya). Return ONLY JSON: {"topics": [{"title": string (max 70 chars, search friendly), "slug": string (kebab-case), "category": string, "tags": string (comma separated, 3-5), "description": string (max 150 chars), "outline": [string] (5 short points), "service_slug": one of building-contractor|civil-engineering|construction-management|interior-design|land-development|renovations-alterations|waterproofing}]}.',
  subject: 'Write 5 different email subject lines (each under 60 characters) for the described email. Return ONLY JSON: {"subjects": [string]}.',
  reply: 'You are drafting a reply for a Pawil Ventures staff member to review and send. Read the conversation and write one helpful, polite reply under 600 characters. Do not promise prices, dates or anything not stated. If you do not know, offer a site visit or a callback. Return ONLY JSON: {"text": string}.',
};

// Three engines can be used: ChatGPT (OpenAI), Gemini (Google) and Claude (Anthropic). Each needs its own key,
// entered in Settings > AI. The one chosen there is the default; staff can pick another when they write.
const NAMES = { openai: 'ChatGPT', gemini: 'Gemini', anthropic: 'Claude' };
function setup(cfg, engine) {
  if (engine === 'gemini') return { key: cfg.geminiKey || (cfg.provider === 'gemini' ? cfg.apiKey : ''), model: cfg.geminiModel, base: config.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com/v1beta' };
  if (engine === 'openai') {
    const own = !cfg.openaiKey && cfg.provider === 'openai';
    return { key: cfg.openaiKey || (own ? cfg.apiKey : ''), model: own ? cfg.model : cfg.openaiModel, base: (own && cfg.baseUrl) || config.env.OPENAI_API_BASE || 'https://api.openai.com/v1' };
  }
  return { key: cfg.provider === 'anthropic' ? cfg.apiKey : '', model: cfg.model, base: (cfg.provider === 'anthropic' && cfg.baseUrl) || 'https://api.anthropic.com' };
}
export async function engines() {
  const cfg = await getGroup('ai');
  const list = Object.keys(NAMES).filter((e) => setup(cfg, e).key).map((id) => ({ id, name: NAMES[id] }));
  return { list, preferred: list.some((e) => e.id === cfg.provider) ? cfg.provider : list[0]?.id || '' };
}
/** The engine to use: the one asked for if it has a key, otherwise the default, otherwise any that has one. */
function pick(cfg, wanted) {
  const engine = [wanted, cfg.provider, 'openai', 'gemini', 'anthropic'].find((e) => NAMES[e] && setup(cfg, e).key);
  if (!engine) throw new HttpError(400, 'AI is not set up yet. Add a ChatGPT or Gemini key in Settings > AI.');
  return engine;
}

async function complete(cfg, system, prompt, maxTokens = 1500, wanted = '') {
  const engine = pick(cfg, wanted);
  const { key, model, base } = setup(cfg, engine);
  const signal = AbortSignal.timeout(maxTokens > 2000 ? 150000 : 60000);
  const request = {
    gemini: [`${base}/models/${encodeURIComponent(model)}:generateContent`, { 'x-goog-api-key': key },
      { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: maxTokens + 2000 } },
      (j) => j.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('')],
    openai: [`${base}/chat/completions`, { Authorization: `Bearer ${key}` },
      { model, max_tokens: maxTokens, messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }] }, (j) => j.choices?.[0]?.message?.content],
    anthropic: [`${base}/v1/messages`, { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      { model, max_tokens: maxTokens, system, messages: [{ role: 'user', content: prompt }] }, (j) => j.content?.map((b) => b.text || '').join('')],
  }[engine];
  const res = await fetch(request[0], { method: 'POST', signal, headers: { ...request[1], 'content-type': 'application/json' }, body: JSON.stringify(request[2]) }).catch(() => null);
  if (!res) throw new HttpError(502, `${NAMES[engine]} could not be reached. Check the connection and try again.`);
  if (!res.ok) throw new HttpError(502, `${NAMES[engine]} returned ${res.status}. Check the key and model in Settings > AI.`);
  const text = request[3](await res.json());
  if (!text) throw new HttpError(502, `${NAMES[engine]} sent an empty reply. Try again.`);
  return text;
}

export async function aiConfigured() {
  return (await engines()).list.length > 0;
}

const unfence = (text) => text.replace(/^\s*```(?:html|json)?\s*/i, '').replace(/```\s*$/, '').trim();
const readJson = (text) => {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new HttpError(502, 'The AI reply could not be read. Try again.');
  try { return JSON.parse(match[0]); } catch { throw new HttpError(502, 'The AI reply could not be read. Try again.'); }
};

export async function generate({ kind, prompt, tone, history, engine }) {
  const cfg = await getGroup('ai');
  if (!KINDS[kind]) throw new HttpError(400, 'Unknown request');
  const system = `${KINDS[kind]}\nBrand voice: ${cfg.brandVoice}\nNever invent prices, guarantees, awards, statistics or client names.`;
  const convo = kind === 'reply' && Array.isArray(history)
    ? `Conversation so far:\n${history.slice(-12).map((m) => `${m.direction === 'in' ? 'Customer' : 'Pawil'}: ${clip(m.body, 500)}`).join('\n')}\n\n` : '';
  return readJson(await complete(cfg, system, `${convo}${tone ? `Tone: ${clip(tone, 60)}\n` : ''}Request: ${clip(prompt, 4000) || 'Write a suitable message.'}`, kind === 'topics' ? 3000 : 1500, engine));
}

/* ---------- Writing help anywhere in the dashboard ---------- */

const ACTIONS = {
  write: 'Write new text for this field.', improve: 'Rewrite the current text so that it is clearer and more persuasive, keeping its meaning and facts.',
  shorten: 'Make the current text about half as long, keeping the key facts.', expand: 'Expand the current text with useful, specific detail. Add no facts that are not given.',
  fix: 'Correct spelling, grammar and punctuation only. Change nothing else.',
};
const MODES = {
  text: 'Return ONLY the text for the field: plain text, no quotation marks, no markdown, no explanation.',
  html: 'Return ONLY clean HTML using <h2>, <h3>, <p>, <ul>, <ol>, <li>, <strong>, <a>. No <h1>, no markdown, no code fences, no inline styles, no explanation.',
  seo: 'Return ONLY JSON: {"seo_title": string (max 60 chars), "seo_description": string (max 150 chars), "slug": string (kebab-case), "focus_keyword": string, "tags": string (3-6, comma separated), "excerpt": string (max 200 chars)}.',
  media: 'Return ONLY JSON for a picture or video in the Pawil Ventures portfolio: {"title": string (max 80 chars, a plain name), "caption": string (max 160 chars, shown under the media), "description": string (max 300 chars, explains what it shows and why it matters), "alt": string (max 120 chars, describes what is seen for screen readers and search)}. Use British spelling. Never invent client names, prices or claims.',
  section: 'Create ONE section of a web page as HTML. Use only <div>, <h2>, <h3>, <p>, <ul>, <li>, <a>, <strong>. Style it with Tailwind CSS utility classes that ALL carry the prefix "pbx-" (for example pbx-py-12 pbx-px-6 pbx-mx-auto pbx-max-w-5xl pbx-grid md:pbx-grid-cols-3 pbx-gap-6 pbx-text-3xl pbx-font-semibold pbx-rounded-lg pbx-border). Put classes on <div> wrappers around headings and paragraphs. No images, no scripts, no <section> tag, no markdown. Return ONLY the HTML.',
};

export async function assist({ mode = 'text', action = 'write', instruction, current, context, tone, engine }) {
  const cfg = await getGroup('ai');
  if (!MODES[mode]) throw new HttpError(400, 'Unknown request');
  const system = `You are the writing assistant of Pawil Ventures Limited, a construction, renovation, interior design and waterproofing company in Kitengela, Kenya.\n${MODES[mode]}\nBrand voice: ${cfg.brandVoice}\nNever invent prices, guarantees, awards, statistics, certifications or client names.`;
  const parts = [mode === 'seo' ? 'Prepare the search engine fields for this content.' : mode === 'media' ? 'Label and describe this media file for the website.' : ACTIONS[action] || ACTIONS.write,
    context && `About: ${clip(context, 600)}`, tone && `Tone: ${clip(tone, 60)}`, instruction && `Instructions from the writer: ${clip(instruction, 2000)}`,
    current && `Current text:\n${clip(current, 12000)}`].filter(Boolean);
  if (!instruction && !current && !context) throw new HttpError(400, 'Say what you would like written');
  const text = unfence(await complete(cfg, system, parts.join('\n\n'), mode === 'text' ? 1200 : 4000, engine));
  if (mode === 'seo' || mode === 'media') return readJson(text);
  return mode === 'text' ? { text: text.replace(/^"([\s\S]*)"$/, '$1') } : { html: cleanBuilderHtml(text) };
}

const ARTICLE_SYSTEM = `You write blog articles for Pawil Ventures Limited, a construction, renovation, interior design and waterproofing company in Kitengela, Kenya (serving Nairobi, Kitengela, Thika, Kitale and beyond).
Write like an experienced, practical contractor explaining things to a homeowner or business owner. Be accurate and specific to Kenya where relevant.
Rules:
- Output ONLY the article body as clean HTML using <h2>, <h3>, <p>, <ul>, <ol>, <li>, <strong>, <a>. No <h1>, no <html>/<body>, no markdown, no code fences, no inline styles.
- 900 to 1,200 words. Short paragraphs. Start with a 2-3 sentence introduction that states the problem and what the reader will learn.
- Use one <h2> per outline point, in order, plus a final <h2>Frequently asked questions</h2> with three <h3> questions and short answers, then a short <h2>Next step</h2> paragraph.
- Use bulleted or numbered lists where they help scanning.
- Use the focus keyword naturally in the introduction and one heading. Never stuff keywords.
- Include 3 to 5 internal links using ONLY the exact URLs given, with natural descriptive anchor text, each used once.
- NEVER invent prices, costs, percentages, statistics, awards, certifications, client names, laws, standard numbers, or guarantees. Describe cost drivers instead of amounts. If unsure of a fact, speak generally.
- Do not promise results. Recommend a site assessment and a professional engineer or architect where safety or approvals are involved.`;

/** Writes the full article HTML for one plan row. `links` is [{ url, label }] of pages it may link to. */
export async function writeArticle({ title, keyword, description, outline, category, links, engine }) {
  const cfg = await getGroup('ai');
  const NL = String.fromCharCode(10);
  const outlineText = (outline || '').split(NL).map((l) => l.trim()).filter(Boolean).map((l) => `- ${l}`).join(NL);
  const linkText = links.map((l) => `- ${l.url} (${l.label})`).join(NL);
  const prompt = ['Title: ' + title, 'Focus keyword: ' + (keyword || title), 'Category: ' + (category || ''),
    'Meta description (for context): ' + (description || ''), 'Outline (one H2 each, in order):', outlineText, '',
    'Pages you may link to (use 3 to 5, exact URLs):', linkText, '', 'Brand voice: ' + cfg.brandVoice, 'Write the article now.'].join(NL);
  const text = await complete(cfg, ARTICLE_SYSTEM, prompt, 4000, engine);
  return text.replace(/^```(?:html)?\s*/i, '').replace(/```\s*$/, '').trim();
}

/** Suggests topics for the next publishing slots. */
export async function suggestTopics(count, existing, { theme, engine } = {}) {
  const NL = String.fromCharCode(10);
  const out = await generate({
    kind: 'topics', engine,
    prompt: `Suggest ${count} new blog topics.${theme ? ` Focus on: ${clip(theme, 300)}.` : ''} Do not repeat these existing titles:${NL}${existing.slice(0, 120).join(NL)}`,
  });
  return Array.isArray(out.topics) ? out.topics : [];
}

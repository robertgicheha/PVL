// The monthly PDF report: Google Analytics, Search Console, Microsoft Clarity and the website's own figures in one
// document, laid out as scorecards, trend charts, bar lists and tables, each compared with the month before.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import { config } from '../config.js';
import { monthMetrics, previousMonthOf } from './metrics.js';
import { monthlyReport } from './report.js';

const fonts = path.join(path.dirname(fileURLToPath(import.meta.url)), '../assets/fonts');
const C = { deep: '#024864', blue: '#047cac', light: '#e3f3fa', ink: '#1f2933', soft: '#5f6b76', line: '#dde3e8', panel: '#f4f8fa', good: '#15803d', bad: '#b91c1c', second: '#d97706' };
const PAGE = { w: 595.28, h: 841.89, m: 36 };
const W = PAGE.w - PAGE.m * 2;
const BOTTOM = PAGE.h - 50;

const monthName = (m) => new Date(`${m}-01T00:00:00Z`).toLocaleString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const shortMonth = (m) => new Date(`${m}-01T00:00:00Z`).toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' });
const dayLabel = (d) => new Date(`${d}T00:00:00Z`).toLocaleString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const num = (v) => (Number(v) || 0).toLocaleString('en-US', { maximumFractionDigits: 0 });
const dec = (v, d = 1) => (Number(v) || 0).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (v, d = 1) => `${dec((Number(v) || 0) * 100, d)}%`;
const secs = (v) => { const s = Math.round(Number(v) || 0); return s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`; };
const usable = (d) => d && !d.error;

export async function reportPdf(month) {
  const [site, m] = await Promise.all([monthlyReport(month), monthMetrics(month)]);
  const before = previousMonthOf(month);
  const doc = new PDFDocument({ size: 'A4', margin: PAGE.m, bufferPages: true, info: { Title: `Pawil Ventures website report, ${monthName(month)}`, Author: 'Pawil Ventures' } });
  doc.registerFont('R', path.join(fonts, 'poppins-latin-400-normal.woff'));
  doc.registerFont('S', path.join(fonts, 'poppins-latin-600-normal.woff'));
  doc.registerFont('B', path.join(fonts, 'poppins-latin-700-normal.woff'));
  const chunks = [];
  doc.on('data', (c) => chunks.push(c));
  const done = new Promise((resolve) => doc.on('end', () => resolve(Buffer.concat(chunks))));

  let y = 0;
  const fit = (text, width, font, size) => {
    let t = String(text ?? '');
    doc.font(font).fontSize(size);
    if (doc.widthOfString(t) <= width) return t;
    while (t.length > 1 && doc.widthOfString(`${t}…`) > width) t = t.slice(0, -1);
    return `${t}…`;
  };
  const write = (text, x, top, { font = 'R', size = 9, color = C.ink, width = W, align = 'left' } = {}) => {
    doc.font(font).fontSize(size).fillColor(color).text(fit(text, width, font, size), x, top, { width, align, lineBreak: false });
  };
  const page = (title, subtitle) => {
    if (y) doc.addPage();
    doc.rect(0, 0, PAGE.w, 64).fill(C.deep);
    write('Pawil Ventures', PAGE.m, 18, { font: 'B', size: 13, color: '#ffffff' });
    write('Website performance report', PAGE.m, 37, { size: 9, color: '#cfe6f1' });
    write(monthName(month), PAGE.m, 22, { font: 'S', size: 11, color: '#ffffff', align: 'right' });
    y = 88;
    write(title, PAGE.m, y, { font: 'B', size: 17 });
    y += 26;
    if (subtitle) {
      doc.font('R').fontSize(9).fillColor(C.soft).text(subtitle, PAGE.m, y, { width: W });
      y = doc.y + 10;
    }
  };
  const ensure = (h) => { if (y + h > BOTTOM) { doc.addPage(); y = PAGE.m + 4; } };
  const heading = (text) => { ensure(40); write(text, PAGE.m, y, { font: 'S', size: 11.5, color: C.deep }); y += 20; };
  const paragraph = (text, { color = C.soft, size = 9 } = {}) => {
    doc.font('R').fontSize(size);
    ensure(doc.heightOfString(text, { width: W }) + 6);
    doc.fillColor(color).text(text, PAGE.m, y, { width: W });
    y = doc.y + 6;
  };
  const notConnected = (name, where) => {
    ensure(46);
    doc.roundedRect(PAGE.m, y, W, 38, 6).fill(C.panel);
    write(`${name} is not connected`, PAGE.m + 12, y + 7, { font: 'S', size: 9.5, width: W - 24 });
    write(where, PAGE.m + 12, y + 21, { size: 8.5, color: C.soft, width: W - 24 });
    y += 48;
  };

  /** A change against last month, coloured by whether it is good news and always shown with its sign. */
  const change = (now, then, lowerIsBetter = false) => {
    if (then === null || then === undefined || !Number(then)) return { text: `no ${shortMonth(before)} data`, color: C.soft };
    const diff = (Number(now) - Number(then)) / Math.abs(Number(then));
    if (Math.abs(diff) < 0.005) return { text: `no change on ${shortMonth(before)}`, color: C.soft };
    const good = lowerIsBetter ? diff < 0 : diff > 0;
    return { text: `${diff > 0 ? '+' : '−'}${dec(Math.abs(diff) * 100)}% on ${shortMonth(before)}`, color: good ? C.good : C.bad };
  };
  const cards = (items, cols = 4) => {
    const gap = 8;
    const cw = (W - gap * (cols - 1)) / cols;
    for (let i = 0; i < items.length; i += cols) {
      ensure(62);
      items.slice(i, i + cols).forEach((c, j) => {
        const x = PAGE.m + j * (cw + gap);
        doc.roundedRect(x, y, cw, 54, 6).fill(C.panel);
        doc.rect(x, y + 8, 2.5, 38).fill(C.blue);
        write(c.label, x + 10, y + 7, { size: 7.5, color: C.soft, width: cw - 16 });
        write(c.value, x + 10, y + 18, { font: 'B', size: 15, width: cw - 16 });
        const d = c.delta || { text: c.note || '', color: C.soft };
        write(d.text, x + 10, y + 39, { size: 7, color: d.color, width: cw - 16 });
      });
      y += 62;
    }
  };

  /** Daily trend lines on one axis (series in the same unit only). */
  const lineChart = (title, days, series, { height = 130 } = {}) => {
    if (!days.length) return;
    ensure(height + 40);
    write(title, PAGE.m, y, { font: 'S', size: 9.5 });
    if (series.length > 1) {
      let lx = PAGE.m + W;
      [...series].reverse().forEach((s) => {
        doc.font('R').fontSize(8);
        lx -= doc.widthOfString(s.name) + 22;
        doc.rect(lx, y + 4, 10, 2.5).fill(s.color);
        write(s.name, lx + 14, y, { size: 8, color: C.soft, width: 200 });
      });
    }
    const top = y + 18; const left = PAGE.m + 34; const right = PAGE.m + W - 4; const bottom = top + height;
    const max = Math.max(1, ...series.flatMap((s) => s.values));
    const step = 10 ** Math.floor(Math.log10(max / 4)) || 1;
    const tick = [1, 2, 2.5, 5, 10].map((k) => k * step).find((k) => k * 4 >= max) || step * 10;
    for (let i = 0; i <= 4; i += 1) {
      const gy = bottom - (i * tick * height) / (tick * 4);
      doc.moveTo(left, gy).lineTo(right, gy).lineWidth(0.5).strokeColor(C.line).stroke();
      write(num(i * tick), PAGE.m, gy - 4, { size: 7, color: C.soft, width: 28, align: 'right' });
    }
    const xAt = (i) => left + (days.length === 1 ? (right - left) / 2 : (i * (right - left)) / (days.length - 1));
    const yAt = (v) => bottom - (v / (tick * 4)) * height;
    series.forEach((s) => {
      s.values.forEach((v, i) => (i ? doc.lineTo(xAt(i), yAt(v)) : doc.moveTo(xAt(i), yAt(v))));
      doc.lineWidth(1.6).strokeColor(s.color).lineJoin('round').stroke();
      if (days.length <= 3) s.values.forEach((v, i) => doc.circle(xAt(i), yAt(v), 2.5).fill(s.color));
    });
    [0, Math.floor((days.length - 1) / 2), days.length - 1].filter((v, i, a) => a.indexOf(v) === i).forEach((i, n, list) => {
      const align = list.length > 1 && n === list.length - 1 ? 'right' : n === 0 ? 'left' : 'center';
      const x = align === 'right' ? xAt(i) - 60 : align === 'center' ? xAt(i) - 30 : xAt(i);
      write(dayLabel(days[i]), x, bottom + 5, { size: 7, color: C.soft, width: 60, align });
    });
    y = bottom + 24;
  };

  /** Horizontal bars, largest first; two can sit side by side. */
  const bars = (title, rows, { x = PAGE.m, width = W, format = num, limit = 8 } = {}) => {
    let top = y;
    write(title, x, top, { font: 'S', size: 9.5, width });
    top += 18;
    const list = (rows || []).filter((r) => r && r.label !== undefined).slice(0, limit);
    if (!list.length) { write('No data for this month.', x, top, { size: 8.5, color: C.soft, width }); return top + 18 - y; }
    const max = Math.max(...list.map((r) => Number(r.value) || 0), 1);
    const labelW = width * 0.42; const valueW = 46; const barW = width - labelW - valueW - 8;
    list.forEach((r) => {
      write(r.label || '(not set)', x, top, { size: 8, width: labelW - 6 });
      doc.rect(x + labelW, top + 2, barW, 8).fill(C.panel);
      doc.rect(x + labelW, top + 2, Math.max(1.5, (barW * (Number(r.value) || 0)) / max), 8).fill(C.blue);
      write(format(r.value), x + labelW + barW + 4, top, { font: 'S', size: 8, width: valueW + 4, align: 'right' });
      top += 15;
    });
    return top + 8 - y;
  };
  const twoBars = (a, b) => {
    const half = (W - 20) / 2;
    const rows = Math.max(Math.min((a[1] || []).length, 8), Math.min((b[1] || []).length, 8), 1);
    ensure(rows * 15 + 34);
    const h1 = bars(a[0], a[1], { width: half, ...(a[2] || {}) });
    const h2 = bars(b[0], b[1], { x: PAGE.m + half + 20, width: half, ...(b[2] || {}) });
    y += Math.max(h1, h2) + 6;
  };

  const table = (title, columns, rows) => {
    ensure(52);
    write(title, PAGE.m, y, { font: 'S', size: 9.5 });
    y += 18;
    const head = () => {
      doc.rect(PAGE.m, y, W, 16).fill(C.light);
      let x = PAGE.m;
      columns.forEach((c) => { write(c.label, x + 6, y + 4, { font: 'S', size: 7.5, color: C.deep, width: c.width - 12, align: c.align || 'left' }); x += c.width; });
      y += 16;
    };
    head();
    if (!rows.length) { write('No data for this month.', PAGE.m + 6, y + 4, { size: 8.5, color: C.soft }); y += 24; return; }
    rows.forEach((r, i) => {
      if (y + 15 > BOTTOM) { doc.addPage(); y = PAGE.m + 4; head(); }
      if (i % 2) doc.rect(PAGE.m, y, W, 15).fill('#fafcfd');
      let x = PAGE.m;
      columns.forEach((c) => {
        const v = c.format ? c.format(r[c.key], r) : r[c.key];
        write(v ?? '', x + 6, y + 3.5, { font: c.strong ? 'S' : 'R', size: 8, width: c.width - 12, align: c.align || 'left' });
        x += c.width;
      });
      doc.moveTo(PAGE.m, y + 15).lineTo(PAGE.m + W, y + 15).lineWidth(0.4).strokeColor(C.line).stroke();
      y += 15;
    });
    y += 12;
  };
  const list = (items) => {
    items.forEach((t) => {
      doc.font('R').fontSize(9);
      ensure(doc.heightOfString(t, { width: W - 14 }) + 4);
      doc.circle(PAGE.m + 3, y + 5.5, 1.8).fill(C.blue);
      doc.fillColor(C.ink).text(t, PAGE.m + 12, y, { width: W - 14 });
      y = doc.y + 4;
    });
    y += 6;
  };

  const ga = usable(m.ga4) ? m.ga4 : null; const gaB = usable(m.ga4Before) ? m.ga4Before : null;
  const gsc = usable(m.gsc) ? m.gsc : null; const gscB = usable(m.gscBefore) ? m.gscBefore : null;
  const cl = m.clarity; const clB = m.clarityBefore;
  const settings = 'Add it in Dashboard > Settings > Metrics. Its figures will appear in the next report.';

  /* ---------- Page 1: summary ---------- */
  const connected = [['Google Analytics', ga], ['Google Search Console', gsc], ['Microsoft Clarity', cl]].map(([n, d]) => `${n}: ${d ? 'included' : 'not available'}`).join('   ·   ');
  page('Monthly summary', `${monthName(month)} compared with ${monthName(before)}. This report brings together Google Analytics (visitors), Google Search Console (Google search), Microsoft Clarity (how people use the pages) and the website's own records (enquiries, uptime). ${connected}.`);
  const summary = [];
  if (ga) {
    summary.push({ label: 'Users (Analytics)', value: num(ga.totals.activeUsers), delta: change(ga.totals.activeUsers, gaB?.totals.activeUsers) },
      { label: 'Sessions', value: num(ga.totals.sessions), delta: change(ga.totals.sessions, gaB?.totals.sessions) },
      { label: 'Page views', value: num(ga.totals.screenPageViews), delta: change(ga.totals.screenPageViews, gaB?.totals.screenPageViews) },
      { label: 'Engagement rate', value: pct(ga.totals.engagementRate), delta: change(ga.totals.engagementRate, gaB?.totals.engagementRate) });
  } else {
    summary.push({ label: 'Visits (own counter)', value: num(m.own.totals.visits), delta: change(m.own.totals.visits, m.own.previous.visits) },
      { label: 'Page views (own counter)', value: num(m.own.totals.views), delta: change(m.own.totals.views, m.own.previous.views) });
  }
  if (gsc) {
    summary.push({ label: 'Google search clicks', value: num(gsc.totals.clicks), delta: change(gsc.totals.clicks, gscB?.totals.clicks) },
      { label: 'Search impressions', value: num(gsc.totals.impressions), delta: change(gsc.totals.impressions, gscB?.totals.impressions) },
      { label: 'Click-through rate', value: pct(gsc.totals.ctr), delta: change(gsc.totals.ctr, gscB?.totals.ctr) },
      { label: 'Average position', value: dec(gsc.totals.position), delta: change(gsc.totals.position, gscB?.totals.position, true) });
  }
  if (cl) {
    summary.push({ label: 'Recorded sessions (Clarity)', value: num(cl.totals.sessions), delta: change(cl.totals.sessions, clB?.totals.sessions) },
      { label: 'Scroll depth', value: `${dec(cl.totals.scrollDepth)}%`, delta: change(cl.totals.scrollDepth, clB?.totals.scrollDepth) },
      { label: 'Rage clicks', value: num(cl.totals.rageClicks), delta: change(cl.totals.rageClicks, clB?.totals.rageClicks, true) },
      { label: 'Dead clicks', value: num(cl.totals.deadClicks), delta: change(cl.totals.deadClicks, clB?.totals.deadClicks, true) });
  }
  summary.push({ label: 'Enquiries', value: num(site.enquiries.total), note: `${num(site.enquiries.won)} won · ${num(site.enquiries.bookings)} bookings` },
    { label: 'Uptime', value: site.uptime.percent === null ? '—' : `${site.uptime.percent}%`, note: `target ${site.uptime.target}%`, delta: site.uptime.percent !== null && site.uptime.percent < site.uptime.target ? { text: `below the ${site.uptime.target}% target`, color: C.bad } : undefined });
  cards(summary);
  y += 6;
  if (ga?.daily.length) lineChart('Users and sessions per day (Google Analytics)', ga.daily.map((d) => d.day), [{ name: 'Sessions', color: C.blue, values: ga.daily.map((d) => d.sessions) }, { name: 'Users', color: C.second, values: ga.daily.map((d) => d.users) }]);
  else if (m.own.daily.length) lineChart('Visits per day (website counter)', m.own.daily.map((d) => d.day), [{ name: 'Visits', color: C.blue, values: m.own.daily.map((d) => d.visits) }]);

  const notes = [...site.recommendations.filter((n) => !/Google Analytics data is not connected|Nothing needs attention/.test(n))];
  if (gsc) {
    const near = gsc.queries.filter((q) => q.position > 8 && q.position <= 20 && q.impressions >= 10);
    if (near.length) notes.push(`${near.length} search term(s) sit just off Google's first page (for example "${near[0].label}", position ${dec(near[0].position)}). Strengthening the matching page could bring them onto page one.`);
    if (gsc.totals.impressions > 200 && gsc.totals.ctr < 0.02) notes.push(`Only ${pct(gsc.totals.ctr)} of searchers who saw the site clicked. Rewrite the page titles and descriptions of the most-seen pages to be more specific.`);
  }
  if (ga && ga.totals.engagementRate && ga.totals.engagementRate < 0.5) notes.push(`Engagement rate is ${pct(ga.totals.engagementRate)}. Check the top entry pages load quickly on phones and make the next step (call, WhatsApp, quote) obvious.`);
  if (cl && cl.totals.rageClicks > 0) notes.push(`Clarity recorded ${num(cl.totals.rageClicks)} rage click(s). Watch those recordings in Clarity to find buttons or images that look clickable but don't respond.`);
  if (cl && cl.totals.scriptErrors > 0) notes.push(`Clarity saw ${num(cl.totals.scriptErrors)} script error(s) in visitors' browsers. Ask the developer to check them.`);
  if (!ga) notes.push(`Google Analytics is not connected, so visitor figures come from the website's own counter. ${settings}`);
  if (!gsc) notes.push(`Google Search Console is not connected, so there are no Google search figures. ${settings}`);
  if (!cl) notes.push(m.status.clarity ? 'Microsoft Clarity is connected but has no saved days for this month yet. One day is saved every night.' : `Microsoft Clarity is not connected. ${settings}`);
  heading('Recommendations');
  list(notes.length ? notes : ['Nothing needs attention this month.']);

  /* ---------- Page 2: Google Analytics ---------- */
  page('Visitors: Google Analytics', 'Who visited, how they found the website and what they looked at.');
  if (ga) {
    cards([
      { label: 'New users', value: num(ga.totals.newUsers), delta: change(ga.totals.newUsers, gaB?.totals.newUsers) },
      { label: 'Average session', value: secs(ga.totals.averageSessionDuration), delta: change(ga.totals.averageSessionDuration, gaB?.totals.averageSessionDuration) },
      { label: 'Bounce rate', value: pct(ga.totals.bounceRate), delta: change(ga.totals.bounceRate, gaB?.totals.bounceRate, true) },
      { label: 'Pages per session', value: dec(ga.totals.sessions ? ga.totals.screenPageViews / ga.totals.sessions : 0, 2), delta: change(ga.totals.sessions ? ga.totals.screenPageViews / ga.totals.sessions : 0, gaB?.totals.sessions ? gaB.totals.screenPageViews / gaB.totals.sessions : null) },
    ]);
    y += 4;
    lineChart('Page views per day', ga.daily.map((d) => d.day), [{ name: 'Page views', color: C.blue, values: ga.daily.map((d) => d.views) }], { height: 110 });
    twoBars(['How people arrived (sessions)', ga.channels], ['Devices (users)', ga.devices]);
    twoBars(['Top sources (sessions)', ga.sources], ['Top cities (users)', ga.cities]);
    table('Most viewed pages', [{ key: 'label', label: 'Page', width: W - 90 }, { key: 'value', label: 'Views', width: 90, align: 'right', format: num, strong: true }], ga.pages);
  } else {
    notConnected('Google Analytics', settings);
    heading("The website's own visit counter");
    cards([
      { label: 'Visits', value: num(m.own.totals.visits), delta: change(m.own.totals.visits, m.own.previous.visits) },
      { label: 'Page views', value: num(m.own.totals.views), delta: change(m.own.totals.views, m.own.previous.views) },
    ], 4);
    twoBars(['Where visits came from', m.own.sources], ['Devices', m.own.devices]);
    table('Most viewed pages', [{ key: 'label', label: 'Page', width: W - 90 }, { key: 'value', label: 'Views', width: 90, align: 'right', format: num, strong: true }], m.own.pages);
  }

  /* ---------- Page 3: Search Console ---------- */
  page('Google search: Search Console', 'How often the website appeared in Google search, how often people clicked, and for which searches. Google reports these figures two to three days late.');
  if (gsc) {
    const days = gsc.daily.map((d) => d.label);
    lineChart('Clicks from Google search per day', days, [{ name: 'Clicks', color: C.blue, values: gsc.daily.map((d) => d.clicks) }], { height: 95 });
    lineChart('Times shown in Google search per day (impressions)', days, [{ name: 'Impressions', color: C.blue, values: gsc.daily.map((d) => d.impressions) }], { height: 95 });
    const searchCols = (first) => [{ key: 'label', label: first, width: W - 250 }, { key: 'clicks', label: 'Clicks', width: 55, align: 'right', format: num, strong: true },
      { key: 'impressions', label: 'Impressions', width: 70, align: 'right', format: num }, { key: 'ctr', label: 'CTR', width: 60, align: 'right', format: (v) => pct(v) }, { key: 'position', label: 'Position', width: 65, align: 'right', format: (v) => dec(v) }];
    table('Top searches', searchCols('Search term'), gsc.queries);
    table('Top pages in Google search', searchCols('Page'), gsc.pages);
    twoBars(['Clicks by device', gsc.devices.map((d) => ({ label: d.label.charAt(0) + d.label.slice(1).toLowerCase(), value: d.clicks }))], ['Clicks by country', gsc.countries.map((d) => ({ label: d.label.toUpperCase(), value: d.clicks }))]);
  } else notConnected('Google Search Console', settings);

  /* ---------- Page 4: Clarity ---------- */
  page('How people use the pages: Microsoft Clarity', 'Scrolling, time spent and signs of frustration from session recordings.');
  if (cl) {
    paragraph(`Based on ${cl.daysRecorded} saved day(s), ${dayLabel(cl.firstDay)} to ${dayLabel(cl.lastDay)}. Clarity only shares the last few days, so the website saves one day every night.`);
    cards([
      { label: 'Recorded sessions', value: num(cl.totals.sessions), delta: change(cl.totals.sessions, clB?.totals.sessions) },
      { label: 'Users (added up daily)', value: num(cl.totals.users), delta: change(cl.totals.users, clB?.totals.users) },
      { label: 'Pages per session', value: dec(cl.totals.pagesPerSession, 2), delta: change(cl.totals.pagesPerSession, clB?.totals.pagesPerSession) },
      { label: 'Average scroll depth', value: `${dec(cl.totals.scrollDepth)}%`, delta: change(cl.totals.scrollDepth, clB?.totals.scrollDepth) },
      { label: 'Active time', value: secs(cl.totals.engagementSeconds), delta: change(cl.totals.engagementSeconds, clB?.totals.engagementSeconds) },
      { label: 'Rage clicks', value: num(cl.totals.rageClicks), delta: change(cl.totals.rageClicks, clB?.totals.rageClicks, true) },
      { label: 'Dead clicks', value: num(cl.totals.deadClicks), delta: change(cl.totals.deadClicks, clB?.totals.deadClicks, true) },
      { label: 'Quick backs', value: num(cl.totals.quickBacks), delta: change(cl.totals.quickBacks, clB?.totals.quickBacks, true) },
      { label: 'Script errors', value: num(cl.totals.scriptErrors), delta: change(cl.totals.scriptErrors, clB?.totals.scriptErrors, true) },
      { label: 'Bot sessions filtered', value: num(cl.totals.bots), note: 'not counted above' },
    ]);
    y += 4;
    lineChart('Recorded sessions per day', cl.daily.map((d) => d.day), [{ name: 'Sessions', color: C.blue, values: cl.daily.map((d) => d.sessions) }], { height: 100 });
    twoBars(['Sessions by device', cl.devices], ['Most visited pages', cl.pages]);
  } else notConnected('Microsoft Clarity', m.status.clarity ? 'Clarity is connected. One day is saved every night, so figures appear from the first full day after connecting.' : settings);

  /* ---------- Page 5: enquiries and the website ---------- */
  const label = { quote: 'Quote requests', contact: 'Contact messages', callback: 'Callback requests', booking: 'Bookings', estimate: 'Estimator enquiries', profile: 'Company profile downloads' };
  page('Enquiries and the website', "From the website's own records: enquiries, content, uptime and maintenance.");
  cards([
    { label: 'Enquiries', value: num(site.enquiries.total), note: `${num(site.enquiries.won)} won` },
    { label: 'Bookings', value: num(site.enquiries.bookings) },
    { label: 'Newsletter sign-ups', value: num(site.enquiries.newsletter) },
    { label: 'Chats', value: num(site.enquiries.chats) },
  ]);
  y += 4;
  twoBars(['Enquiries by type', site.enquiries.byType.map((r) => ({ label: label[r.type] || r.type, value: r.total }))], ['Where enquiries came from', site.enquiries.bySource.map((r) => ({ label: r.source, value: r.total }))]);
  table('Website health', [{ key: 'k', label: 'Check', width: W - 160 }, { key: 'v', label: 'This month', width: 160, align: 'right', strong: true }], [
    { k: 'Uptime', v: site.uptime.percent === null ? 'no checks recorded' : `${site.uptime.percent}% (target ${site.uptime.target}%)` },
    { k: 'Average response check', v: `${num(site.uptime.averageMs)} ms` },
    { k: 'Backups', v: `${num(site.operations.backups)} (${num(site.operations.backupsFailed)} failed)` },
    { k: 'Messages sent / failed', v: `${num(site.operations.messagesSent)} / ${num(site.operations.messagesFailed)}` },
    { k: 'Failed sign-in attempts', v: num(site.operations.failedLogins) },
    { k: 'Campaigns sent', v: num(site.content.campaigns.length) },
    { k: 'Review requests sent', v: num(site.content.reviewRequests) },
  ]);
  heading(`Articles published (${site.content.posts.length})`);
  if (site.content.posts.length) list(site.content.posts); else paragraph('No blog posts were published this month.');

  /* ---------- Footer on every page ---------- */
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i += 1) {
    doc.switchToPage(range.start + i);
    doc.page.margins.bottom = 0;
    doc.moveTo(PAGE.m, PAGE.h - 34).lineTo(PAGE.w - PAGE.m, PAGE.h - 34).lineWidth(0.5).strokeColor(C.line).stroke();
    write(`${new URL(config.siteUrl).host} · Generated ${new Date().toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' })}`, PAGE.m, PAGE.h - 27, { size: 7.5, color: C.soft });
    write(`Page ${i + 1} of ${range.count}`, PAGE.m, PAGE.h - 27, { size: 7.5, color: C.soft, align: 'right' });
  }
  doc.end();
  return done;
}

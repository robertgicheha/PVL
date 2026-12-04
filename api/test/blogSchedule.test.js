import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addInternalLinks, computeSlots, internalLinkCount, seoTitle, wordCount } from '../src/lib/blogSchedule.js';

const eat = (d) => new Date(d.getTime() + 3 * 3600000).toISOString().slice(0, 16).replace('T', ' ');

test('December 2026 has posts on the 1st and 3rd Monday and the Thursday of those weeks, at 09:00 EAT', () => {
  const slots = computeSlots({ startDate: '2026-12-01', months: 1 });
  assert.deepEqual(slots.map(eat), ['2026-12-07 09:00', '2026-12-10 09:00', '2026-12-21 09:00', '2026-12-24 09:00']);
});

test('a year gives 48 slots, all on Mondays or Thursdays, none in weeks 2 or 4', () => {
  const slots = computeSlots({ startDate: '2026-12-01', months: 12 });
  assert.equal(slots.length, 48);
  for (const s of slots) {
    const local = new Date(s.getTime() + 3 * 3600000);
    assert.ok([1, 4].includes(local.getUTCDay()), `${eat(s)} is not Monday or Thursday`);
    assert.ok(local.getUTCHours() === 9);
  }
  const days = slots.map((s) => new Date(s.getTime() + 3 * 3600000)).filter((d) => d.getUTCDay() === 1).map((d) => d.getUTCDate());
  assert.ok(days.every((d) => (d >= 1 && d <= 7) || (d >= 15 && d <= 21)), `unexpected Mondays: ${days}`);
});

test('months where the 1st is a Monday still use that Monday as week 1', () => {
  const slots = computeSlots({ startDate: '2026-06-01', months: 1 }); // 1 June 2026 is a Monday
  assert.deepEqual(slots.map(eat), ['2026-06-01 09:00', '2026-06-04 09:00', '2026-06-15 09:00', '2026-06-18 09:00']);
});

test('slots roll over the year end', () => {
  const slots = computeSlots({ startDate: '2026-12-01', months: 2 });
  assert.equal(eat(slots.at(-1)), '2027-01-21 09:00');
});

test('SEO titles stay within 60 characters', () => {
  assert.equal(seoTitle('Signs Your Roof Needs Waterproofing Before the Rains'), 'Signs Your Roof Needs Waterproofing Before the Rains');
  const long = seoTitle('Strategic Material Procurement in Kenya: How Savvy Home-Builders and Investors Cut Costs');
  assert.ok(long.length <= 60, long);
  assert.ok(seoTitle('A very long title without any colon that keeps going and going and going well past sixty characters').length <= 60);
});

test('internal links are added once, never inside headings or existing links', () => {
  const html = '<h2>Waterproofing basics</h2><p>Good waterproofing protects a roof. Our <a href="/projects">projects</a> show it. Book a site visit for waterproofing advice.</p>';
  const out = addInternalLinks(html, [
    { url: '/services/waterproofing', phrases: ['waterproofing'] },
    { url: '/book-a-visit', phrases: ['site visit'] },
    { url: '/projects', phrases: ['projects'] },
  ], { max: 5 });
  assert.equal(out.added, 2);
  assert.ok(out.html.includes('<h2>Waterproofing basics</h2>'), 'heading untouched');
  assert.equal((out.html.match(/href="\/services\/waterproofing"/g) || []).length, 1);
  assert.ok(out.html.includes('<a href="/book-a-visit">site visit</a>'));
  assert.equal((out.html.match(/href="\/projects"/g) || []).length, 1, 'existing link not duplicated');
  assert.equal(internalLinkCount(out.html), 3);
});

test('word counts ignore tags', () => {
  assert.equal(wordCount('<p>One <strong>two</strong> three</p>'), 3);
});

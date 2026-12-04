import assert from 'node:assert/strict';
import test from 'node:test';
import { buildRecord } from '../src/lib/content.js';
import { aiEngineFromReferrer, estimate, slotsForDate } from '../src/lib/rules.js';
import { cleanHtml, decrypt, encrypt, normalisePhone } from '../src/lib/util.js';
import { resources } from '../src/resources.js';
import { services } from '../seed/services.js';
import { locations, pages } from '../seed/site.js';

test('Kenyan phone numbers are normalised', () => {
  for (const input of ['0708 292 674', '+254 708 292674', '708292674', '254708292674']) {
    assert.equal(normalisePhone(input), '254708292674');
  }
  assert.equal(normalisePhone('12'), null);
});

test('content HTML is sanitised and H1 is demoted', () => {
  const html = cleanHtml('<h1>A</h1><script>x()</script><a href="javascript:x()" onclick="y()">b</a><img src="/a.webp" onerror="z()">');
  assert.match(html, /<h2>A<\/h2>/);
  assert.doesNotMatch(html, /script|javascript|onclick|onerror/);
});

test('encryption round-trips and detects tampering', () => {
  const sealed = encrypt(Buffer.from('secret'));
  assert.equal(decrypt(sealed).toString(), 'secret');
  sealed[sealed.length - 1] ^= 1;
  assert.throws(() => decrypt(sealed));
});

test('visit slots: weekdays and Saturday mornings, never Sunday or short notice', () => {
  const now = new Date('2026-12-01T00:00:00Z');
  assert.equal(slotsForDate('2026-12-07', now).length, 7); // Monday
  assert.equal(slotsForDate('2026-12-05', now).length, 4); // Saturday
  assert.equal(slotsForDate('2026-12-06', now).length, 0); // Sunday
  assert.equal(slotsForDate('2026-12-01', now).length, 0); // under 24 hours
  assert.equal(slotsForDate('2026-13-45', now).length, 0);
  assert.equal(slotsForDate('2026-12-07', now)[0].toISOString(), '2026-12-07T06:00:00.000Z'); // 9 AM EAT
});

test('estimator returns a range and rejects bad input', () => {
  const rates = { perSquareMetre: { Standard: 1000 }, typeFactor: { Bungalow: 1 }, spreadPercent: 10 };
  assert.deepEqual(estimate({ area: 100, type: 'Bungalow', finish: 'Standard' }, { ...rates, perSquareMetre: { Standard: 10000 } }),
    { low: 900000, high: 1100000, currency: 'KES' });
  assert.equal(estimate({ area: -1, type: 'Bungalow', finish: 'Standard' }, rates), null);
  assert.equal(estimate({ area: 100, type: 'Castle', finish: 'Standard' }, rates), null);
});

test('AI referrers are recognised by exact host only', () => {
  assert.equal(aiEngineFromReferrer('https://chatgpt.com/'), 'ChatGPT');
  assert.equal(aiEngineFromReferrer('https://www.perplexity.ai/search'), 'Perplexity');
  assert.equal(aiEngineFromReferrer('https://chatgpt.com.evil.test/'), null);
  assert.equal(aiEngineFromReferrer('not a url'), null);
});

test('CMS requires alt text and rejects off-site redirects', () => {
  assert.throws(() => buildRecord(resources.posts, { title: 'T', image: '/uploads/a.webp' }), (e) => 'image_alt' in e.fields);
  assert.throws(() => buildRecord(resources.redirects, { from_path: '/a', to_path: '//evil.test' }), (e) => 'to_path' in e.fields);
  assert.equal(buildRecord(resources.posts, { title: 'Héllo World!' }).slug, 'hello-world');
});

test('seed SEO titles and descriptions are within limits', () => {
  for (const item of [...services, ...locations, ...pages]) {
    assert.ok(item.seo_title.length <= 60, `${item.slug} title ${item.seo_title.length}`);
    assert.ok(item.seo_description.length <= 155, `${item.slug} description ${item.seo_description.length}`);
  }
  assert.equal(services.length, 7);
  assert.equal(locations.length, 4);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countyList, findCounty, readPlace, townsOf } from '../src/lib/geo.js';

test('there are 47 counties, numbered 1 to 47 in the official order', () => {
  const list = countyList();
  assert.equal(list.length, 47);
  assert.deepEqual(list.map((c) => c.code), Array.from({ length: 47 }, (_, i) => i + 1));
  assert.equal(list[0].name, 'Mombasa');
  assert.equal(list[33].name, 'Kajiado');
  assert.equal(list[46].name, 'Nairobi');
});

test('every county has towns, with no duplicates', () => {
  for (const { code, name } of countyList()) {
    const towns = townsOf(code);
    assert.ok(towns.length >= 4, `${name} has too few towns`);
    assert.equal(new Set(towns.map((t) => t.toLowerCase())).size, towns.length, `${name} has duplicate towns`);
  }
});

test('a county can be found by name, number or messy spelling', () => {
  assert.equal(findCounty('kajiado').code, 34);
  assert.equal(findCounty('34').name, 'Kajiado');
  assert.equal(findCounty('  trans   nzoia ').name, 'Trans Nzoia');
  assert.equal(findCounty('Atlantis'), null);
});

test('towns come from the chosen county only', () => {
  assert.ok(townsOf('Kajiado').includes('Kitengela'));
  assert.ok(!townsOf('Kajiado').includes('Thika'));
  assert.ok(townsOf('Kiambu').includes('Thika'));
});

test('a place needs a county and a town when required, and builds the location text', () => {
  assert.throws(() => readPlace({}, { required: true }), (e) => Boolean(e.fields.county));
  assert.throws(() => readPlace({ county: 'Kajiado' }, { required: true }), (e) => Boolean(e.fields.town));
  const ok = readPlace({ county: 'Kajiado', town: 'Kitengela', location: 'Near the church' }, { required: true });
  assert.deepEqual(ok, { county: 'Kajiado', town: 'Kitengela', location: 'Near the church, Kitengela, Kajiado County' });
});

test('a town from another county is refused, unless the visitor chose Other and typed it', () => {
  assert.throws(() => readPlace({ county: 'Kajiado', town: 'Thika' }, { required: true }), (e) => Boolean(e.fields.town));
  const other = readPlace({ county: 'Kajiado', town: 'Kenyatta Road Market', townOther: true }, { required: true });
  assert.equal(other.town, 'Kenyatta Road Market');
  assert.throws(() => readPlace({ county: 'Kajiado', town: '<script>x</script>', townOther: true }, { required: true }), (e) => Boolean(e.fields.town));
});

test('an unknown county is refused, and the place is optional for other forms', () => {
  assert.throws(() => readPlace({ county: 'Atlantis', town: 'X' }), (e) => Boolean(e.fields.county));
  assert.deepEqual(readPlace({}), { county: null, town: null, location: null });
});

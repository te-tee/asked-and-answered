import { test } from 'node:test';
import assert from 'node:assert/strict';
import { districtOf, cityLayout, OTHER } from '../src/engine/districts.js';

test('subjects fall into districts by the words in their titles', () => {
  assert.equal(districtOf('Bed and Breakfast Accommodation'), 'Housing');
  assert.equal(districtOf('Section 106'), 'Planning and building');
  assert.equal(districtOf('Parking fines issued in 2024'), 'Roads and parking');
  assert.equal(districtOf('No Known Next of Kin'), 'Health and deaths');
  assert.equal(districtOf('Business rates accounts in credit'), 'Money and contracts');
  assert.equal(districtOf('Cyber attacks on the council 2020-2024'), 'Council and staff');
  assert.equal(districtOf('Fly-tipping incidents 2024'), 'Environment and leisure');
  assert.equal(districtOf('Something nobody has words for'), OTHER);
});

test('the city layout gives every tower its own cell and keeps districts apart', () => {
  const titles = ['Housing', 'Housing data', 'Social housing', 'Parking fines', 'Parking permits', 'Section 106', 'Potholes', 'Libraries', 'Mystery'];
  const subjects = titles.map((title, i) => ({ title, n: 10 - i, lit: 1 }));
  const L = cityLayout(subjects);
  assert.equal(L.towers.length, subjects.length, 'a small city keeps every subject');
  const cells = new Set(L.towers.map((t) => `${t.x.toFixed(2)},${t.z.toFixed(2)}`));
  assert.equal(cells.size, L.towers.length, 'no two towers share a cell');
  for (const t of L.towers) {
    const d = L.districts.find((x) => x.name === t.district);
    assert.ok(Math.abs(t.x - d.x) <= d.w / 2 && Math.abs(t.z - d.z) <= d.d / 2, `${titles[t.i]} stands inside ${d.name}`);
  }
  for (const a of L.districts) for (const b of L.districts) {
    if (a === b) continue;
    const apart = Math.abs(a.x - b.x) >= (a.w + b.w) / 2 - 1e-6 || Math.abs(a.z - b.z) >= (a.d + b.d) / 2 - 1e-6;
    assert.ok(apart, `${a.name} and ${b.name} don't overlap`);
  }
  const housing = L.towers.filter((t) => t.district === 'Housing');
  const centre = L.districts.find((d) => d.name === 'Housing');
  assert.equal(housing[0].x, centre.x, 'the tallest tower in a district stands in its middle');
});

test('a large city leaves subjects asked twice without a tower, and counts them', () => {
  const subjects = Array.from({ length: 200 }, (_, i) => ({ title: `Parking ${i}`, n: i < 50 ? 5 : 2, lit: 1 }));
  const L = cityLayout(subjects);
  assert.equal(L.towers.length, 50);
  assert.equal(L.small, 150);
  assert.equal(L.districts[0].small, 150);
});

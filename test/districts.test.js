import { test } from 'node:test';
import assert from 'node:assert/strict';
import { districtOf, cityLayout, OTHER, cleanSubject, subjectName } from '../src/engine/districts.js';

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

test('every row of districts runs the full width of the city, so its streets stay straight', () => {
  const titles = ['Housing', 'Housing data', 'Social housing', 'Parking fines', 'Parking permits', 'Section 106', 'Potholes', 'Libraries', 'Funerals', 'Council tax', 'Mystery'];
  const L = cityLayout(titles.map((title, i) => ({ title, n: 20 - i, lit: 1 })));
  const rows = Map.groupBy(L.districts, (d) => d.z.toFixed(3));
  assert.ok(rows.size > 1, 'more than one row');
  for (const row of rows.values()) {
    assert.ok(Math.abs(Math.min(...row.map((d) => d.x - d.w / 2)) + L.width / 2) < 1e-6);
    assert.ok(Math.abs(Math.max(...row.map((d) => d.x + d.w / 2)) - L.width / 2) < 1e-6);
    assert.equal(new Set(row.map((d) => d.d.toFixed(3))).size, 1, 'one depth per row');
  }
});

test('a large city leaves subjects asked twice without a tower, and counts them', () => {
  const subjects = Array.from({ length: 200 }, (_, i) => ({ title: `Parking ${i}`, n: i < 50 ? 5 : 2, lit: 1 }));
  const L = cityLayout(subjects);
  assert.equal(L.towers.length, 50);
  assert.equal(L.small, 150);
  assert.equal(L.districts[0].small, 150);
});

test('a subject is named without the request wording around it', () => {
  assert.equal(cleanSubject('This is a request for Business Rates information'), 'Business Rates information');
  assert.equal(cleanSubject('FOI Request - Looked After Children'), 'Looked After Children');
  assert.equal(cleanSubject('Request for information regarding roadworks'), 'Roadworks');
  assert.equal(cleanSubject('Bridge Condition FOI Request'), 'Bridge Condition');
  assert.equal(cleanSubject('request for street works opening notices our ref: LON1/7908/JLH'), 'Street works opening notices');
  assert.equal(cleanSubject('Section 106'), 'Section 106');
  assert.equal(cleanSubject('Parking fines issued in 2024'), 'Parking fines issued in 2024');
});

test('a subject keeps its own title unless it was written as a request', () => {
  const titles = ['This is a request for Business Rates information', 'Business Rates', 'Business Rates', 'Business Rates', 'Business rates credits'];
  assert.equal(subjectName(titles[0], titles), 'Business Rates');
  assert.equal(subjectName('Section 106', ['Section 106', 'S106 agreements', 'S106 agreements', 'S106 agreements']), 'Section 106');
  assert.equal(subjectName('electric vehicle charging points', []), 'Electric vehicle charging points');
  assert.equal(subjectName('FOI - Art Work', ['FOI - Art Work', 'Murals']), 'Art Work');
});

test('a subject named as a question takes the title its requests share', () => {
  const titles = ['How many roads/streets in Barnet London Borough?', 'Potholes', 'Potholes', 'Potholes', 'Pothole repairs'];
  assert.equal(subjectName(titles[0], titles), 'Potholes');
  assert.equal(subjectName('What is the budget?', ['What is the budget?']), 'What is the budget?');
});

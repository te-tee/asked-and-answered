import test from 'node:test';
import assert from 'node:assert/strict';
import { holidaysFor, workingDayTest, holidayName } from '../src/engine/holidays.js';
import { easterSunday, addMonths, nthWeekday } from '../src/engine/dates.js';

// Reference lists copied from GOV.UK bank-holidays.json (England and Wales, Scotland, Northern Ireland) and OPM's
// federal holiday page, both read on 15 Dec 2026.
const GOVUK = {
  'england-and-wales': ['2025-01-01','2025-04-18','2025-04-21','2025-05-05','2025-05-26','2025-08-25','2025-12-25','2025-12-26','2026-01-01','2026-04-03','2026-04-06','2026-05-04','2026-05-25','2026-08-31','2026-12-25','2026-12-28','2027-01-01','2027-03-26','2027-03-29','2027-05-03','2027-05-31','2027-08-30','2027-12-27','2027-12-28'],
  scotland: ['2025-01-01','2025-01-02','2025-04-18','2025-05-05','2025-05-26','2025-08-04','2025-12-01','2025-12-25','2025-12-26','2026-01-01','2026-01-02','2026-04-03','2026-05-04','2026-05-25','2026-06-15','2026-08-03','2026-11-30','2026-12-25','2026-12-28','2027-01-01','2027-01-04','2027-03-26','2027-05-03','2027-05-31','2027-08-02','2027-11-30','2027-12-27','2027-12-28'],
  'northern-ireland': ['2025-01-01','2025-03-17','2025-04-18','2025-04-21','2025-05-05','2025-05-26','2025-07-14','2025-08-25','2025-12-25','2025-12-26','2026-01-01','2026-03-17','2026-04-03','2026-04-06','2026-05-04','2026-05-25','2026-07-13','2026-08-31','2026-12-25','2026-12-28','2027-01-01','2027-03-17','2027-03-26','2027-03-29','2027-05-03','2027-05-31','2027-07-12','2027-08-30','2027-12-27','2027-12-28'],
};
const OPM = {
  2025: ['2025-01-01','2025-01-20','2025-02-17','2025-05-26','2025-06-19','2025-07-04','2025-09-01','2025-10-13','2025-11-11','2025-11-27','2025-12-25'],
  2026: ['2026-01-01','2026-01-19','2026-02-16','2026-05-25','2026-06-19','2026-07-03','2026-09-07','2026-10-12','2026-11-11','2026-11-26','2026-12-25'],
  // OPM lists Fri 31 Dec 2027 (New Year's Day 2028, observed) under 2028; it is a 2027 date, so it belongs here.
  2027: ['2027-01-01','2027-01-18','2027-02-15','2027-05-31','2027-06-18','2027-07-05','2027-09-06','2027-10-11','2027-11-11','2027-11-25','2027-12-24','2027-12-31'],
};
const years = (cal, ys) => ys.flatMap((y) => [...holidaysFor(cal, y).keys()]);

for (const [div, dates] of Object.entries(GOVUK)) {
  test(`UK ${div} 2025-2027 match GOV.UK exactly`, () => {
    assert.deepEqual(years(div, [2025, 2026, 2027]), dates);
  });
}

test('uk-any is the union of all three UK divisions', () => {
  const union = [...new Set(Object.values(GOVUK).flat())].sort();
  assert.deepEqual(years('uk-any', [2025, 2026, 2027]), union);
});

for (const [y, dates] of Object.entries(OPM)) {
  test(`US federal ${y} matches OPM`, () => assert.deepEqual(years('us-federal', [Number(y)]), dates));
}

test('German nationwide holidays 2026', () => {
  assert.deepEqual(years('de-federal', [2026]), ['2026-01-01','2026-04-03','2026-04-06','2026-05-01','2026-05-14','2026-05-25','2026-10-03','2026-12-25','2026-12-26']);
});

test('Easter Sunday', () => {
  assert.equal(easterSunday(2025), '2025-04-20');
  assert.equal(easterSunday(2026), '2026-04-05');
  assert.equal(easterSunday(2027), '2027-03-28');
  assert.equal(easterSunday(2038), '2038-04-25');
});

test('date helpers', () => {
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonths('2028-01-31', 1), '2028-02-29');
  assert.equal(addMonths('2026-12-15', 1), '2027-01-15');
  assert.equal(nthWeekday(2026, 5, 1, -1), '2026-05-25');
});

test('closures and names', () => {
  const isWorking = workingDayTest('uk-any', [{ date: '2026-12-24', name: 'Christmas Eve closure' }]);
  assert.equal(isWorking('2026-12-24'), false);
  assert.equal(isWorking('2026-12-23'), true);
  assert.equal(isWorking('2026-12-26'), false); // Saturday
  assert.equal(holidayName('uk-any', '2026-12-24', [{ date: '2026-12-24', name: 'Christmas Eve closure' }]), 'Christmas Eve closure');
  assert.equal(holidayName('uk-any', '2026-07-13'), 'Battle of the Boyne (Orangemen’s Day) (substitute day)');
});

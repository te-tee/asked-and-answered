#!/usr/bin/env node
// Writes ui/public/sample-foi-log.csv: three years of a fictional council's FOI log (Kestrel Bay Borough Council),
// exported the way case systems do it, with its own column names. It is the "Use a sample log" file under the repeat
// map, so the map shown for it is a different council from the demo's, built only from a CSV. Fixed seed: the file is
// the same every run.
import { writeFileSync } from 'node:fs';

let seed = 20261216;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rnd() * a.length)];

// Subjects people keep asking about, with the different ways they ask. {y} is a year, left out of some phrasings.
const REPEATS = [
  [9, ['Number of fixed penalty notices for littering', 'Littering fixed penalty notices issued', 'How many littering fines has the council issued', 'Fixed penalty notices for dropping litter']],
  [8, ['Council spending on agency staff', 'Agency staff spend by department', 'How much the council spends on agency workers', 'Spending on temporary agency staff']],
  [7, ['Empty business properties and rates owed', 'List of empty commercial properties with business rates', 'Vacant business premises on the rates list', 'Empty non-domestic properties list']],
  [7, ['Number of potholes reported and repaired', 'Pothole reports and repairs', 'How many potholes were reported to the council', 'Potholes reported and fixed']],
  [6, ['Contracts with private parking enforcement firms', 'Parking enforcement contractor and contract value', 'Who runs parking enforcement for the council', 'Parking enforcement contract details']],
  [6, ['Number of households in temporary accommodation', 'Households placed in temporary accommodation', 'Temporary accommodation placements for homeless households', 'How many families are in temporary accommodation']],
  [5, ['Council IT systems and software suppliers', 'Software contracts and IT suppliers used by the council', 'List of IT systems and their suppliers', 'IT software suppliers and contract end dates']],
  [5, ['Fly-tipping incidents and prosecutions', 'Number of fly-tipping reports and prosecutions', 'Fly-tipping cases reported', 'How many fly-tipping incidents were reported']],
  [4, ['Staff earning over 100,000 pounds', 'Senior staff salaries above 100,000', 'Number of employees paid more than 100,000', 'Officers earning over 100k']],
  [4, ['Public toilets closed by the council', 'Closure of public toilets', 'Which public toilets has the council closed', 'Public toilet closures']],
  [4, ['Dog fouling reports and enforcement action', 'Dog fouling enforcement', 'Dog mess complaints and enforcement action', 'Reports of dog fouling on pavements']],
  [3, ['Number of trees felled by the council', 'Street trees removed by the council', 'Trees cut down on council land']],
  [3, ['Cost of the town hall refurbishment', 'Town hall refurbishment spending', 'How much the town hall renovation cost']],
  [3, ['Complaints about noise from neighbours', 'Noise nuisance complaints received', 'Number of neighbour noise complaints']],
  [3, ['Electric vehicle charging points installed', 'Number of public EV charging points', 'Electric car chargers installed by the council']],
  [2, ['Councillor expenses claims', 'Expenses claimed by councillors']],
  [2, ['Housing benefit overpayments recovered', 'Overpaid housing benefit recovered by the council']],
  [2, ['Cyber security incidents and ransomware attacks', 'Ransomware or cyber attacks on council systems']],
  [2, ['Use of consultants for the local plan', 'Consultancy spend on the local plan']],
  [2, ['Pest control call-outs for rats', 'Rat infestations reported to pest control']],
];
// One-off questions: asked once in three years.
const ONCE = [
  'Cost of the Christmas lights display', 'Swimming pool opening hours changes', 'Allotment waiting list length', 'Number of food hygiene inspections',
  'Licensed taxi drivers with points', 'Graffiti removal requests', 'Council owned farmland tenancies', 'Market trader pitch fees',
  'Bus shelter advertising income', 'Playground equipment safety inspections', 'Cemetery burial plot prices', 'Council tax single person discounts',
  'Air quality monitoring stations', 'Japanese knotweed on council land', 'Street lighting switched off at night', 'Library book stock purchases',
  'Grit bins locations', 'Wedding ceremony bookings at the register office', 'Council mobile phone contracts', 'Sports pitch hire charges',
  'Asbestos in council buildings', 'Social media advertising spend', 'Twinning association funding', 'Mayoral car costs',
  'Number of HMO licences issued', 'Beach lifeguard cover', 'Car park season ticket sales', 'Hedgehog crossing signs',
  'Defibrillators on council buildings', 'Stray dogs collected', 'Planning enforcement notices served', 'Disabled facilities grants approved',
  'Council pension fund fossil fuel investments', 'Tree preservation orders made', 'Coastal erosion defence spending', 'Art collection valuations',
  'Clinical waste collections', 'Bulky waste collection charges', 'Recycling contamination rates', 'Garden waste subscriptions',
  'Water fountains in parks', 'Rough sleeper count', 'Payments to the local football club', 'Use of facial recognition cameras',
  'Staff sickness absence days', 'Apprenticeship levy spending', 'Gender pay gap figures', 'Office space occupancy since 2020',
  'Pigeon control measures', 'Marina berth fees', 'Skateboard park maintenance', 'Council owned shops vacancies',
  'Public spaces protection orders', 'Selective licensing of landlords', 'Allotment rent increases', 'Cost of legal advice on the leisure centre',
  'Number of fire safety inspections in flats', 'Council use of zero hours contracts', 'Community grants awarded', 'Highway verge cutting schedule',
  'Unadopted roads list', 'Contaminated land register', 'Abandoned vehicles removed', 'Bins missed by collection crews',
  'Electoral register sales', 'Parish council precepts', 'Beach hut waiting list', 'Leisure centre membership numbers',
  'Business grants paid during the pandemic', 'Credit card spending by officers', 'Translation and interpreting costs', 'Hospitality and gifts register',
  'Chief executive recruitment costs', 'Litter bin emptying frequency', 'Seafront parking income', 'Council housing void properties',
  'Right to buy sales', 'Section 106 contributions received', 'Community infrastructure levy spending', 'Sewer flooding reports',
  'CCTV cameras operated by the council', 'Car parking spaces for disabled badge holders', 'Pay and display machines that take cash', 'Weed killer glyphosate use',
  'Council tax arrears enforcement agents', 'Food bank referrals by the council', 'Warm spaces funding', 'Holiday activities and food programme',
];

const START = Date.UTC(2023, 0, 9);
const END = Date.UTC(2025, 11, 12);
const DAY = 864e5;
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const dmy = (t) => { const s = iso(t); return `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`; };
const weekday = (t) => { const d = new Date(t).getUTCDay(); return d === 0 ? t + DAY : d === 6 ? t + 2 * DAY : t; };
const DECISIONS = [
  [0.68, 'Granted'], [0.14, 'Partially granted'], [0.08, 'Refused - exemption applied'], [0.07, 'Not held'], [0.03, 'Withdrawn'],
];
const decision = () => { let x = rnd(); for (const [p, d] of DECISIONS) { if ((x -= p) < 0) return d; } return 'Granted'; };

const reqs = [];
for (const [times, phrasings] of REPEATS) {
  // asks spread over the three years, roughly evenly, so each one has had time to be answered before the next
  for (let i = 0; i < times; i++) {
    const slot = (END - START) / times;
    const t = START + slot * i + rnd() * slot * 0.8;
    reqs.push({ t: weekday(Math.round(t / DAY) * DAY), title: i === 0 ? phrasings[0] : pick(phrasings) });
  }
}
for (const title of ONCE) reqs.push({ t: weekday(START + Math.floor(rnd() * ((END - START) / DAY)) * DAY), title });
// a round-robin: the same request sent by one campaign to many councils, eight copies in a week
const rr = weekday(Date.UTC(2024, 9, 14));
for (let i = 0; i < 8; i++) reqs.push({ t: weekday(rr + Math.floor(rnd() * 4) * DAY), title: 'Spending on translation of council documents into other languages' });
reqs.push({ t: weekday(Date.UTC(2023, 4, 3)), title: 'Spending on translation of council documents into other languages' });

reqs.sort((a, b) => a.t - b.t);
const rows = [['Case Ref', 'Received', 'Responded', 'Decision', 'Subject']];
reqs.forEach((r, i) => {
  const ref = `KBC/FOI/${new Date(r.t).getUTCFullYear()}/${String(i + 1).padStart(4, '0')}`;
  const open = r.t > END - 18 * DAY;
  const done = open ? null : weekday(r.t + (9 + Math.floor(rnd() * 18)) * DAY);
  rows.push([ref, dmy(r.t), done ? dmy(done) : '', done ? decision() : 'Open', r.title]);
});
const cell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
writeFileSync(new URL('../ui/public/sample-foi-log.csv', import.meta.url), rows.map((r) => r.map(cell).join(',')).join('\n') + '\n');
console.log(`${rows.length - 1} rows`);

import { daysAgo } from './scenario.js';

// Two fictional neighbours for the demo, as if each had brought in its published disclosure log. Some of their
// answers are the same questions Wrenmouth has open (journalists send round-robins to every council), most aren't.
// [title, days ago answered, outcome, in the council's words]
const ASHMERE = [
  ['Compensation claims for pothole damage, 2025', 34, 'released', 'Released in full'],
  ['Cyber attacks and ransomware incidents 2021 to 2025', 41, 'part-released', 'Part released: attack methods withheld under s.31(1)(a)'],
  ['Temporary accommodation costs and households placed, 2025/26', 18, 'released', 'Released in full'],
  ['Changes to library opening hours from 2027', 60, 'not-held', 'Not held: no proposals drafted'],
  ['Public health funerals list', 12, 'released', 'Released: we publish the list monthly'],
  ['Council tax refunds paid in 2024/25', 95, 'released', 'Released in full'],
  ['Fly-tipping incidents and fines 2024', 140, 'released', 'Released in full'],
  ['Home to school transport for SEND pupils', 77, 'released', 'Released in full'],
  ['Staff sickness absence by department', 120, 'part-released', 'Part released: small numbers withheld under s.40(2)'],
  ['Business rates (NNDR) properties list', 55, 'released', 'Released: already published, s.21'],
  ['Short term lets complaints and enforcement', 200, 'released', 'Released in full'],
  ['CCTV cameras operated by the council', 160, 'refused', 'Refused: camera locations withheld under s.31(1)(a)'],
  ['Agency staff spending 2024/25', 88, 'released', 'Released in full'],
  ['Trees felled on council land in 2024', 230, 'released', 'Released in full'],
  ['Councillor expenses claims 2024/25', 70, 'released', 'Released: already published, s.21'],
  ['Children in care placed out of area', 110, 'part-released', 'Part released: s.40(2)'],
];
const FENMOOR = [
  ['Compensation claims for pothole damage received and paid out in 2025', 22, 'released', 'Released in full'],
  ['Cyber attacks against the council since 2021', 39, 'refused', 'Refused: s.31(1)(a), disclosure would help attackers'],
  ['Use of generative AI tools such as ChatGPT and Microsoft Copilot', 15, 'released', 'Released: policy and licence numbers'],
  ['Air quality monitoring data for 2025', 30, 'released', 'Pointed to the published data (EIR reg 6(1)(b))'],
  ['Consultancy contracts awarded in 2025', 48, 'part-released', 'Part released: contract values withheld under s.43(2)'],
  ['Bus lane fines issued in 2024', 130, 'released', 'Released in full'],
  ['Dog fouling fixed penalty notices', 175, 'released', 'Released in full'],
  ['IT contracts and renewal dates', 66, 'released', 'Released in full'],
  ['Number of empty homes in the district', 150, 'released', 'Released in full'],
  ['Housing register waiting list by band', 90, 'released', 'Released in full'],
  ['Planning enforcement complaints 2024', 210, 'released', 'Released in full'],
  ['Senior officer salaries over £100,000', 105, 'released', 'Released: already published, s.21'],
  ['Domestic abuse services commissioned', 185, 'part-released', 'Part released: refuge addresses withheld under s.38'],
  ['Swimming pool opening hours and usage', 240, 'released', 'Released in full'],
];

const answers = (rows, prefix, today) => rows.map(([title, ago, outcome, said], i) => ({ ref: `${prefix}-${String(1400 + i * 7)}`, title, answeredAt: daysAgo(today, ago), outcome, said, url: null }));

export const demoNeighbours = (today) => [
  { name: 'Ashmere Borough Council', answers: answers(ASHMERE, 'ABC', today) },
  { name: 'Fenmoor District Council', answers: answers(FENMOOR, 'FDC', today) },
];

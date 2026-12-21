// Text → concept tokens for matching requests. Deterministic and explainable: every match can be traced to the
// words both requests share. Steps: fold case and accents, collapse known multi-word phrases into one concept,
// drop request boilerplate and stop words, stem lightly, map synonyms onto one concept, and pull out the years asked
// about (calendar and financial years) so "2024" vs "2025" can be told apart from "same subject".

const STOP = new Set(
  `a about above after again against all also am an and any are aren as at be because been before being below between both but by
  can could did do does doing down during each either few for from further had has have having he her here hers herself him
  himself his how i if in into is it its itself just let me more most my myself no nor not now of off on once only or other
  our ours ourselves out over own per same she should so some such than that the their theirs them themselves then there these
  they this those through to too under until up very was we were what when where which while who whom why will with within
  would you your yours yourself yourselves via eg ie etc` .split(/\s+/),
);

// Words every FOI request uses; they say nothing about what is being asked for.
const BOILERPLATE = new Set(
  `dear sir madam please kindly provide provided providing send supply request requests requested requesting information
  freedom act foi foia eir environmental regulations would like wish copy copies details detail regarding relating related
  relation following thank thanks regards sincerely yours faithfully kind confirm confirmation possible format electronic
  spreadsheet excel csv email reply response respond answer year years number numbers total totals figure figures data
  breakdown broken down list listing including include includes held hold council authority organisation organization
  department public body bodies like know tell help question questions ask asking yes each every month months period date
  dates since recent recently current currently last past many much amount amounts` .split(/\s+/),
);

// Multi-word phrases that mean one thing, matched before splitting into words.
const PHRASES = [
  [/\bpenalty charge notices?\b|\bparking (?:fines?|tickets?)\b|\bpcns?\b/g, ' pcn '],
  [/\bbus lane (?:fines?|penalt(?:y|ies)|contraventions?)\b/g, ' buslane '],
  [/\bartificial intelligence\b|\bgenerative ai\b|\bgen ai\b|\blarge language models?\b|\bllms?\b|\bchatgpt\b|\bcopilot\b/g, ' ai '],
  [/\bcyber[- ]?(?:attacks?|incidents?|security incidents?)\b|\bransomware\b|\bcyber ?security breach(?:es)?\b/g, ' cyberattack '],
  [/\bagency (?:staff|workers?)\b|\blocums?\b|\binterim (?:staff|managers?)\b|\btemporary staff\b/g, ' agencystaff '],
  [/\bfly[- ]?tipping\b/g, ' flytipping '],
  [/\belectric vehicle charg\w*(?: points?)?\b|\bev charg\w*(?: points?)?\b|\bcharging points?\b/g, ' evcharging '],
  [/\bair quality\b|\bnitrogen dioxide\b|\bno2\b|\bpm2\.?5\b/g, ' airquality '],
  [/\btemporary accommodation\b|\bbed and breakfast\b|\bb&b\b/g, ' tempaccommodation '],
  [/\brough sleep\w*\b|\bstreet homeless\w*\b/g, ' roughsleeping '],
  [/\bsettlement agreements?\b|\bnon[- ]disclosure agreements?\b|\bndas?\b/g, ' settlementagreement '],
  [/\bgifts? (?:and|&) hospitality\b/g, ' giftshospitality '],
  [/\bsickness absence\b|\bsick (?:days|leave)\b|\bstaff absence\b/g, ' sicknessabsence '],
  [/\bfacial recognition\b|\blive facial\b/g, ' facialrecognition '],
  [/\bcctv\b|\bsurveillance cameras?\b/g, ' cctv '],
  [/\bcouncil tax\b/g, ' counciltax '],
  [/\bsocial workers?\b/g, ' socialworker '],
  [/\bschool meals?\b|\bfree school meals?\b|\bschool dinners?\b/g, ' schoolmeals '],
  [/\bspecial educational needs\b|\bsend\b(?= (?:pupils|children|transport|tribunal|provision))|\behcps?\b|\beducation,? health and care plans?\b/g, ' sen '],
  [/\b(?:empty|vacant|unoccupied) (?:residential )?(?:homes|properties|dwellings|houses)\b/g, ' emptyhomes '],
  [/\btree (?:felling|removals?)\b|\btrees? (?:felled|removed|cut down)\b/g, ' treefelling '],
  [/\benergy (?:bills?|costs?|use|consumption)\b|\bgas and electricity\b|\belectricity and gas\b/g, ' energy '],
  [/\bpothole\w*\b|\broad defects?\b|\bcarriageway defects?\b/g, ' pothole '],
  [/\bcompensation claims?\b|\bpublic liability claims?\b|\binsurance claims?\b/g, ' claim '],
  [/\bsoftware licen[cs]es?\b|\bmicrosoft licen[cs]\w*\b/g, ' software licence '],
  [/\bdrones?\b|\bunmanned aerial\b|\buavs?\b/g, ' drone '],
];

// Many words, one concept.
const SYNONYMS = {
  spend: 'spend spending spent spends expenditure expenditures expense expenses cost costs costing paid pay payment payments outlay invoiced invoices invoice',
  consultant: 'consultant consultants consultancy consultancies consulting adviser advisers advisor advisors',
  contract: 'contract contracts contracted contractor contractors',
  staff: 'staff employee employees employed workforce personnel headcount officers',
  salary: 'salary salaries remuneration wages wage earnings',
  car: 'car cars vehicle vehicles fleet van vans',
  complaint: 'complaint complaints complained',
  fine: 'fine fines penalty penalties',
  school: 'school schools academy academies pupil pupils',
  legal: 'legal lawyer lawyers solicitor solicitors barrister barristers counsel litigation',
  translation: 'translation translations translator translators interpreter interpreters interpreting',
  councillor: 'councillor councillors mayor',
  allowance: 'allowance allowances',
  library: 'library libraries',
  closure: 'closure closures closed close closing',
  homeless: 'homeless homelessness',
  vacancy: 'vacancy vacancies vacant unfilled',
  waiting: 'waiting wait waits waitlist backlog backlogs',
  arrear: 'arrear arrears debt debts owed outstanding',
  camera: 'camera cameras',
  speed: 'speed speeding',
  budget: 'budget budgets budgeted',
  repair: 'repair repairs repaired fix fixed fixing',
  incident: 'incident incidents',
  report: 'report reports reported reporting',
  meeting: 'meeting meetings minutes',
};
const SYN = new Map();
for (const [concept, words] of Object.entries(SYNONYMS)) for (const w of words.split(/\s+/)) SYN.set(w, concept);

// Concepts that carry money or contracts: matching on them is worth more to a records officer.
export const MONEY_CONCEPTS = new Set(['spend', 'contract', 'salary', 'budget', 'allowance', 'arrear', 'claim', 'fine', 'pcn']);

const IRREGULAR = { children: 'child', people: 'person', men: 'man', women: 'woman', analyses: 'analysis', criteria: 'criterion' };

/** Light suffix stripping: enough to join plurals and verb forms without mangling names. */
export function stem(w) {
  if (IRREGULAR[w]) return IRREGULAR[w];
  if (w.length <= 3 || /\d/.test(w)) return w;
  if (w.endsWith('ies') && w.length > 4) return `${w.slice(0, -3)}y`;
  if (/(ss|us|is)$/.test(w)) return w;
  if (/(ches|shes|xes|sses|zes)$/.test(w)) return w.slice(0, -2);
  if (w.endsWith('s')) return w.slice(0, -1);
  if (w.endsWith('ing') && w.length > 5) return w.slice(0, -3);
  if (w.endsWith('ed') && w.length > 4) return w.slice(0, -2);
  return w;
}

const fold = (s) =>
  String(s ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/&/g, ' and ');

// Same as fold() but one character in, one character out, so match positions line up with the original text.
const foldSame = (s) =>
  [...String(s ?? '')]
    .map((ch) => {
      const f = ch.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      return f.length === ch.length ? f : ch;
    })
    .join('')
    .replace(/’/g, "'");

/**
 * Periods the request is about, as labels: calendar years ("2025") and financial years ("2024/25", written
 * "2024/25", "2024-25" or "2024/2025"). Ranges such as "2020-2024" or "2019 to 2021" expand to each year.
 * Financial and calendar years are kept apart on purpose: "2024/25" does not cover "2025".
 */
// Case references in a title: planning applications (2024/0030/P, 2024/0030P) and penalty charge notices
// (CU72212755), and lettered case numbers such as licensing or enforcement files (HMOAA/23/67946, ENF/0673/21). Each names one case, so two titles that name different cases are not the same request however alike
// the words are. Request references such as CAM12873 are left out: they point back to an earlier request, which is
// exactly the one worth finding. Not matched: plain years and year ranges.
const REF = /\b(?:(?:19|20)\d\d\/\d{3,5}\/?[a-z]{1,4}|[a-z]{2}\d{8}|[a-z]{2,6}\/\d{2,5}\/\d{2,6})\b/gi;
// Years that name a law, not a period: "Housing Act 2004", "Licensing Regulations 2018".
const LAW_YEAR = /\b(act|regulations?)\s+(?:of\s+)?(19|20)\d\d\b/gi;

/** Case references in `text`, normalised ("2024/0030/P" and "2024/0030P" are one reference). */
export function refsIn(text) {
  return [...new Set([...String(text ?? '').matchAll(REF)].map((m) => m[0].toLowerCase().replace(/[/-]/g, '')))].sort();
}

// An answer that covers only part of a period: "to date", "so far", "first half", or a month range shorter than a year
// ("Jan–Jun 2025"; "April 2024 to March 2025" is a whole financial year and doesn't count). Read in the earlier answer,
// so "2025" asked again isn't called answered when the figures stopped in June.
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH_WORD = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const MONTH_RANGE = new RegExp(`\\b${MONTH_WORD}\\.?(?:\\s+(?:19|20)\\d\\d)?\\s*(?:-|–|—|to|until|through)\\s*${MONTH_WORD}\\b`, 'gi');
const PART_WORDS = /\b(?:(?:financial )?year to date|ytd|(?<!up )to date|so far(?! as)|up to (?:now|today|the present)|first (?:half|quarter|six months|three months|nine months))\b/i;
export function partPeriodIn(text) {
  const s = String(text ?? '');
  const w = s.match(PART_WORDS);
  if (w) return w[0];
  for (const m of s.matchAll(MONTH_RANGE)) {
    const a = MONTHS.indexOf(m[1].slice(0, 3).toLowerCase());
    const b = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase());
    if ((b - a + 12) % 12 !== 11) return m[0];
  }
  return null;
}

// A request for "the latest" figures names no year, so an old answer can look like a full match. Read in the new request.
export function asksLatest(text) {
  const m = String(text ?? '').match(/\b(latest|most recent|up[- ]to[- ]date)\b/i);
  return m ? m[1].toLowerCase() : null;
}

export function yearsIn(text) {
  let s = fold(String(text ?? '').replace(REF, ' ').replace(LAW_YEAR, '$1'));
  const years = new Set();
  s = s.replace(/\b(19\d\d|20\d\d)\s*(\/|-|–|to)\s*(20\d\d|\d\d)\b/g, (all, a0, sep, b0) => {
    const a = Number(a0);
    let b = Number(b0);
    const short = b0.length === 2;
    if (short) b = Math.floor(a / 100) * 100 + b;
    if (b === a + 1 && (short || sep === '/')) {
      years.add(`${a}/${String(b).slice(2)}`);
      return ' ';
    }
    if (b >= a && b - a <= 10) {
      for (let y = a; y <= b; y++) years.add(String(y));
      return ' ';
    }
    return all;
  });
  for (const m of s.matchAll(/\b(19\d\d|20\d\d)\b/g)) years.add(m[1]);
  return [...years].sort();
}

/**
 * Concept tokens with the surface words that produced them: [{ c: 'spend', w: 'spending' }, …].
 * Years are left out on purpose; they are compared separately.
 */
export function concepts(text) {
  let s = fold(text);
  const out = [];
  // phrases first, remembering the words they replaced so highlights can find them
  for (const [re, rep] of PHRASES) {
    s = s.replace(re, (m) => {
      out.push({ c: rep.trim().split(' ')[0], w: m.trim(), phrase: true });
      const rest = rep.trim().split(' ').slice(1);
      for (const r of rest) out.push({ c: r, w: m.trim(), phrase: true });
      return ' ';
    });
  }
  for (const raw of s.split(/[^a-z0-9£$€]+/)) {
    if (!raw || /^\d+$/.test(raw) || raw.length < 2) continue;
    if (/^[£$€]/.test(raw)) {
      out.push({ c: 'spend', w: raw });
      continue;
    }
    if (STOP.has(raw) || BOILERPLATE.has(raw)) continue;
    const syn = SYN.get(raw);
    if (syn) {
      out.push({ c: syn, w: raw });
      continue;
    }
    const st = stem(raw);
    if (STOP.has(st) || BOILERPLATE.has(st)) continue;
    out.push({ c: SYN.get(st) ?? st, w: raw });
  }
  return out;
}

/** Adjacent concept pairs ("consultant contract"), for a small bonus when phrasing matches, not just words. */
export function bigrams(cs) {
  const out = new Set();
  for (let i = 1; i < cs.length; i++) if (cs[i - 1].c !== cs[i].c) out.add(`${cs[i - 1].c} ${cs[i].c}`);
  return out;
}

/**
 * Split text into segments, marking words that belong to any of `hit` concepts, for highlighting in the UI.
 * Returns [{ t: 'text', hit: false }, { t: 'consultancy', hit: true }, …].
 */
export function highlight(text, hit) {
  const want = hit instanceof Set ? hit : new Set(hit);
  const src = String(text ?? '');
  const marks = [];
  // phrase matches
  for (const [re, rep] of PHRASES) {
    const cs = rep.trim().split(' ');
    if (!cs.some((c) => want.has(c))) continue;
    const r = new RegExp(re.source, 'gi');
    for (const m of foldSame(src).matchAll(r)) marks.push([m.index, m.index + m[0].length]);
  }
  // word matches (folding keeps length for Latin text, which is what requests are written in)
  for (const m of src.matchAll(/[A-Za-zÀ-ÿ0-9£$€’']+/g)) {
    const raw = fold(m[0]);
    if (STOP.has(raw) || BOILERPLATE.has(raw) || /^\d+$/.test(raw)) continue;
    const c = /^[£$€]/.test(raw) ? 'spend' : SYN.get(raw) ?? SYN.get(stem(raw)) ?? stem(raw);
    if (want.has(c)) marks.push([m.index, m.index + m[0].length]);
  }
  marks.sort((a, b) => a[0] - b[0]);
  const segs = [];
  let pos = 0;
  for (const [a, b] of marks) {
    if (a < pos) continue;
    if (a > pos) segs.push({ t: src.slice(pos, a), hit: false });
    segs.push({ t: src.slice(a, b), hit: true });
    pos = b;
  }
  if (pos < src.length) segs.push({ t: src.slice(pos), hit: false });
  return segs;
}

/** "2021–2025", "2023/24 and 2024/25", "2019, 2021 and 2023": a list of period labels as a reader would say it. */
// Months a request names ("October 2024", "July to December 2024", "October 24 to December 24", "18 March 2023 to
// 18 March 2024"), as "2024-10" tokens. Recurring data requests ask for the same query month after month, so two
// requests can share every word and every year and still ask for different months. Dates that only say when an
// earlier request was received or a figure was taken ("received in April 2024", "data as of 17 May 2024") are left out.
const MONTH_DATE = `(?:\\d{1,2}(?:st|nd|rd|th)?\\s+)?${MONTH_WORD}\\.?`;
const MONTH_SPAN = new RegExp(`\\b${MONTH_DATE}(?:\\s+((?:19|20)\\d\\d|'?\\d\\d)(?!\\d))?,?\\s*(?:-|–|—|to|until|through|through to)\\s*${MONTH_DATE}\\s+((?:19|20)\\d\\d|'?\\d\\d)(?!\\d)`, 'gi');
const MONTH_ONE = new RegExp(`\\b${MONTH_DATE}\\s*((?:19|20)\\d\\d)\\b`, 'gi');
// "01/03/24 to 31/03/24": day/month/year, as UK requests write them
const DMY_SPAN = /\b\d{1,2}[/.](\d{1,2})[/.]((?:19|20)?\d\d)\s*(?:-|–|—|to|until)\s*\d{1,2}[/.](\d{1,2})[/.]((?:19|20)?\d\d)\b/g;
const NOT_ASKED = new RegExp(`\\b(?:(?:received|dated|sent|submitted|responded to|as (?:at|of))\\s+(?:in|on)?\\s*(?:the\\s+)?${MONTH_DATE}\\s+(?:19|20)\\d\\d\\b|on\\s+${MONTH_DATE}\\s+(?:19|20)\\d\\d,?\\s+you\\b)`, 'gi');
const BETWEEN = new RegExp(`\\bbetween\\s+(${MONTH_DATE}(?:\\s+(?:19|20)\\d\\d)?)\\s+and\\s+`, 'gi');
const MAX_SPAN = 60;
function fullYear(y) {
  const n = Number(String(y).replace("'", ''));
  return n < 100 ? 2000 + n : n;
}
export function monthsIn(text) {
  let s = String(text ?? '').replace(NOT_ASKED, ' ').replace(BETWEEN, (all, from) => `${from} to `);
  const out = new Set();
  const key = (y, m) => `${y}-${String(m + 1).padStart(2, '0')}`;
  s = s.replace(MONTH_SPAN, (all, m1, y1, m2, y2) => {
    const a = MONTHS.indexOf(m1.slice(0, 3).toLowerCase());
    const b = MONTHS.indexOf(m2.slice(0, 3).toLowerCase());
    const yb = fullYear(y2);
    const ya = y1 ? fullYear(y1) : a <= b ? yb : yb - 1;
    const n = (yb - ya) * 12 + (b - a);
    if (n < 0 || n > MAX_SPAN) return all;
    for (let i = 0; i <= n; i++) out.add(key(ya + Math.floor((a + i) / 12), (a + i) % 12));
    return ' ';
  });
  s = s.replace(DMY_SPAN, (all, m1, y1, m2, y2) => {
    const a = Number(m1) - 1;
    const b = Number(m2) - 1;
    const ya = fullYear(y1);
    const yb = fullYear(y2);
    const n = (yb - ya) * 12 + (b - a);
    if (a < 0 || a > 11 || b < 0 || b > 11 || n < 0 || n > MAX_SPAN) return all;
    for (let i = 0; i <= n; i++) out.add(key(ya + Math.floor((a + i) / 12), (a + i) % 12));
    return ' ';
  });
  for (const m of s.matchAll(MONTH_ONE)) out.add(key(Number(m[2]), MONTHS.indexOf(m[1].slice(0, 3).toLowerCase())));
  return [...out].sort();
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function formatMonths(ms) {
  const parts = [];
  const at = (t) => t.split('-').map(Number);
  const next = (t) => {
    const [y, m] = at(t);
    return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
  };
  const name = (t, withYear = true) => {
    const [y, m] = at(t);
    return withYear ? `${MONTH_NAMES[m - 1]} ${y}` : MONTH_NAMES[m - 1];
  };
  for (let i = 0; i < ms.length; ) {
    let j = i;
    while (j + 1 < ms.length && ms[j + 1] === next(ms[j])) j++;
    if (j === i) parts.push(name(ms[i]));
    else parts.push(`${name(ms[i], at(ms[i])[0] !== at(ms[j])[0])}–${name(ms[j])}`);
    i = j + 1;
  }
  return parts;
}

export function formatYears(list) {
  const ys = [...new Set(list.map(String))].sort();
  if (ys.length && ys.every((y) => /^\d{4}-\d{2}$/.test(y))) {
    const flat = formatMonths(ys);
    return flat.length > 1 ? `${flat.slice(0, -1).join(', ')} and ${flat.at(-1)}` : flat[0];
  }
  const parts = [];
  for (let i = 0; i < ys.length; ) {
    let j = i;
    while (j + 1 < ys.length && /^\d{4}$/.test(ys[j]) && /^\d{4}$/.test(ys[j + 1]) && Number(ys[j + 1]) === Number(ys[j]) + 1) j++;
    parts.push(j - i >= 2 ? `${ys[i]}–${ys[j]}` : ys.slice(i, j + 1).join(', '));
    i = j + 1;
  }
  const flat = parts.join(', ').split(', ');
  return flat.length > 1 ? `${flat.slice(0, -1).join(', ')} and ${flat.at(-1)}` : flat[0] ?? '';
}

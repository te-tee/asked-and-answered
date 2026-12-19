// Districts for the Repeat City: subjects grouped by what they're about, so the city reads as neighbourhoods
// (Housing, Planning, Roads and parking...) instead of one crowded centre. A subject joins the first district whose
// words appear in its title; anything else goes to "Other". It's a reading aid, not a classification the app relies on.

export const DISTRICTS = [
  ['Housing', /\b(housing|homeless\w*|tenan\w+|hmos?|accommodation|right[- ]to[- ]buy|bed and breakfast|empty (home|propert)\w*|void|council homes?|homes for ukraine|lettings?|landlords?|private rented|dwellings?|damp|mould|disabled adaptations?|supported living|properties|property|estates?|leasehold\w*|rent)\b/i],
  ['Planning and building', /\b(planning|section 106|s106|s\.106|building (control|regulations)|development|pre-?application|enforcement|cil|community infrastructure|listed building|conservation|biodiversity|demolition|local plan|building notices?|[a-z]{1,3}\/\d{3,})\b/i],
  ['Social care', /\b(social care|social work\w*|adults?|care (homes?|act|settings?|leavers?|packages?)|safeguarding|looked after|foster\w*|placements?|children'?s homes?|domiciliary|home care|deprivation of liberty|dols|carers?|technology enabled care|semi-independent|exploitation|domestic (violence|abuse)|survivors?|asylum|refugees?|unaccompanied|residential care|direct payments?|learning disabilit\w+|mental health)\b/i],
  ['Schools and children', /\b(schools?|ehcps?|special educational|sen|send|education\w*|eotas|alternative provision|pupils?|nurser\w+|childcare|children|child|young people|youth|admissions?|academ\w+)\b/i],
  ['Roads and parking', /\b(parking|pcns?|penalty charge|roads?|highways?|potholes?|streets?|traffic|electric vehicles?|ev charg\w+|charging points?|blue badges?|transport|cycl\w+|ltns?|low traffic|bus(es)?|lighting|pavements?|cctv|speed|cameras?|permits?|vehicles?|cars?|cpz|roadworks?)\b/i],
  ['Environment and leisure', /\b(waste|bins?|recycl\w+|fly[- ]?tip\w*|noise|environmental|pollution|air quality|trees?|parks?|green spaces?|climate|carbon|energy|flood\w*|graffiti|pest\w*|toilets?|dog\w*|animals?|fouling|fixed penalty|fpns?|litter|cleaning|libraries|library|leisure|sports?|swimming|pools?|allotments?|cemeter\w+)\b/i],
  ['Money and contracts', /\b(business rates|rates|council tax|contracts?|spend\w*|expenditure|procurement|budget\w*|financ\w+|pensions?|debts?|invoices?|grants?|arrears|credit|payments?|suppliers?|consultan\w+|purchase\w*|costs?|income|revenue|household support|benefits?|liability|relief|insurance|claims?|fees?|charges?|funding|fund|bailiffs?|nndr|write-on)\b/i],
  ['Health and deaths', /\b(funerals?|next of kin|public health|health|deaths?|deceased|burials?|cremations?|mortuary|coroner|food (hygiene|safety)|hygiene|inspection reports?|covid|drugs?|smoking|vaccin\w+)\b/i],
  ['Council and staff', /\b(staff\w*|employees?|salar\w+|councillors?|cllrs?|mayors?|agency|sickness|hr|workforce|recruit\w*|it|ict|systems?|software|cyber|ransomware|data|ai|chatgpt|copilot|foi|complaints?|elections?|members?|officers?|fleet|senior management|management|contacts?|contact centre|structure|meetings?|letter before claim|legal|working abroad|booking|policy|policies|equality|diversity|translation|interpret\w+)\b/i],
  ['Licensing and trading', /\b(licen[cs]\w*|taxis?|private hire|premises|gambling|street trading|dog breeding|trading standards|alcohol|markets?|businesses|commercial)\b/i],
];
export const OTHER = 'Everything else';

export function districtOf(title) {
  const t = String(title ?? '');
  for (const [name, re] of DISTRICTS) if (re.test(t)) return name;
  return OTHER;
}

/** Cells of a side-by-side grid, nearest the centre first. */
function spiral(n) {
  const r = Math.ceil(Math.sqrt(n) / 2) + 1;
  const cells = [];
  for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) cells.push([x, z, Math.max(Math.abs(x), Math.abs(z)), Math.hypot(x, z), Math.atan2(z, x)]);
  // square rings keep a district's plate square; within a ring, nearest first
  cells.sort((a, b) => a[2] - b[2] || a[3] - b[3] || a[4] - b[4]);
  return cells.slice(0, n).map(([x, z]) => [x, z]);
}

/**
 * Lays the city out: a square plate per district, its tallest tower in the middle, plates packed in rows with streets
 * between them and the biggest districts in the middle row.
 * @param subjects  [{ title, n, lit }] busiest first
 * @param opts.minTower  subjects asked fewer times than this get no tower when the city is large (they're counted)
 * @returns { towers: [{ i, x, z, district }], districts: [{ name, x, z, w, d, towers, small }], width, depth }
 */
export function cityLayout(subjects, { cell = 1.3, street = 2.4, minTower = 3, large = 150 } = {}) {
  const cut = subjects.length > large ? minTower : 0;
  const groups = new Map();
  subjects.forEach((s, i) => {
    const name = districtOf(s.title);
    if (!groups.has(name)) groups.set(name, { name, members: [], small: 0 });
    const g = groups.get(name);
    if (s.n >= cut) g.members.push(i);
    else g.small += 1;
  });
  const plates = [...groups.values()]
    .filter((g) => g.members.length)
    .map((g) => {
      const cells = spiral(g.members.length);
      const ext = Math.max(0, ...cells.map(([x, z]) => Math.max(Math.abs(x), Math.abs(z))));
      return { ...g, cells, size: (2 * ext + 1) * cell + cell * 0.6 };
    })
    // the catch-all goes last, at the edge of the city, so the named districts hold the middle
    .sort((a, b) => (a.name === OTHER) - (b.name === OTHER) || b.members.length - a.members.length);

  // rows about as wide as the whole city is deep
  const area = plates.reduce((a, p) => a + (p.size + street) ** 2, 0);
  const target = Math.sqrt(area) * 1.25;
  const rows = [];
  for (const p of plates) {
    let row = rows.find((r) => r.width + p.size + street <= target || !r.items.length);
    if (!row) {
      row = { items: [], width: 0, depth: 0 };
      rows.push(row);
    }
    row.items.push(p);
    row.width += p.size + (row.items.length > 1 ? street : 0);
    row.depth = Math.max(row.depth, p.size);
  }
  // the row with the biggest district goes in the middle, and in each row the biggest plate stands in the middle
  const order = [];
  rows.forEach((r, i) => (i % 2 ? order.push(r) : order.unshift(r)));
  const centreOut = (items) => {
    const out = [];
    items.forEach((p, i) => (i % 2 ? out.push(p) : out.unshift(p)));
    return out;
  };
  const depth = order.reduce((a, r) => a + r.depth, 0) + street * Math.max(0, order.length - 1);
  const width = Math.max(...order.map((r) => r.width));
  const towers = [];
  const districts = [];
  let z = -depth / 2;
  for (const r of order) {
    let x = -r.width / 2;
    for (const p of centreOut(r.items)) {
      const cx = x + p.size / 2;
      const cz = z + r.depth / 2;
      districts.push({ name: p.name, x: cx, z: cz, w: p.size, d: p.size, towers: p.members.length, small: p.small });
      p.members.forEach((i, k) => {
        const [gx, gz] = p.cells[k];
        towers.push({ i, x: cx + gx * cell, z: cz + gz * cell, district: p.name });
      });
      x += p.size + street;
    }
    z += r.depth + street;
  }
  const small = [...groups.values()].reduce((a, g) => a + g.small, 0);
  return { towers, districts, width, depth, small, cut };
}

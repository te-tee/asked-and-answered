// The access-to-information laws the clock knows. Every rule the app applies carries its citation so the officer can
// check it. Where the law leaves room (or we weren't sure), the clock picks the earlier date: an operational deadline,
// never legal advice. Sources are listed in docs/LEGAL_NOTES.md.

export const LAWS = {
  'uk-foia': {
    id: 'uk-foia',
    short: 'FOIA',
    label: 'UK FOIA',
    name: 'Freedom of Information Act 2000',
    country: 'UK',
    calendar: 'uk-any',
    base: { kind: 'working', days: 20, cite: 'FOIA s.10(1)' },
    workingDayCite: 'FOIA s.10(6): weekends, Christmas Day, Good Friday and bank holidays anywhere in the UK do not count',
    clarification: { mode: 'restart', cite: 'FOIA s.1(3) and s.10(6): the 20 working days start again when the clarification arrives' },
    fee: { mode: 'pause', cite: 'FOIA s.10(2): days from the fees notice to payment are disregarded' },
    extensions: [{ kind: 'pit', label: 'Public interest extension', addDays: 20, cite: 'FOIA s.10(3); ICO guidance: no more than 20 extra working days' }],
    alreadyPublished: { cite: 'FOIA s.21', label: 'Information accessible by other means' },
    repeated: { cite: 'FOIA s.14(2)', label: 'Repeated request' },
    publishing: { cite: 'FOIA s.19 publication scheme; ICO recommends a disclosure log' },
  },
  'uk-eir': {
    id: 'uk-eir',
    short: 'EIR',
    label: 'UK EIR',
    name: 'Environmental Information Regulations 2004',
    country: 'UK',
    calendar: 'uk-any',
    base: { kind: 'working', days: 20, cite: 'EIR reg 5(2)' },
    workingDayCite: 'EIR reg 2(1): "working day" as in FOIA s.10(6)',
    clarification: { mode: 'restart', cite: 'EIR reg 9(4): the time limit runs from receipt of the further particulars' },
    // EIR charging doesn't clearly stop the clock, so we don't pause it: the earlier date is the safe one.
    fee: { mode: 'none', cite: 'EIR reg 8: charges do not pause this clock (earlier date kept on purpose)' },
    extensions: [{ kind: 'complex', label: 'Complex and voluminous', addDays: 20, cite: 'EIR reg 7(1): up to 40 working days in total' }],
    alreadyPublished: { cite: 'EIR reg 6(1)(b)', label: 'Already publicly available and easily accessible' },
    repeated: { cite: 'EIR reg 12(4)(b)', label: 'Manifestly unreasonable' },
    publishing: { cite: 'EIR reg 4: proactive dissemination' },
  },
  'scot-foisa': {
    id: 'scot-foisa',
    short: 'FOISA',
    label: 'Scotland FOISA',
    name: 'Freedom of Information (Scotland) Act 2002',
    country: 'UK',
    calendar: 'scotland',
    base: { kind: 'working', days: 20, cite: 'FOISA s.10(1)' },
    workingDayCite: 'FOISA s.73: weekends, Christmas Day and Scottish bank holidays do not count',
    clarification: { mode: 'restart', cite: 'FOISA s.1(3) and s.10(1)(b): the 20 working days run from receipt of the further information' },
    fee: { mode: 'none', cite: 'Fees notices: not paused here (earlier date kept on purpose)' },
    extensions: [],
    alreadyPublished: { cite: 'FOISA s.25', label: 'Information otherwise accessible' },
    repeated: { cite: 'FOISA s.14(2)', label: 'Repeated request' },
    publishing: { cite: 'FOISA s.23 publication scheme' },
  },
  'us-foia': {
    id: 'us-foia',
    short: 'FOIA',
    label: 'US FOIA',
    name: 'Freedom of Information Act, 5 U.S.C. § 552',
    country: 'US',
    calendar: 'us-federal',
    base: { kind: 'working', days: 20, cite: '5 U.S.C. 552(a)(6)(A)(i)' },
    workingDayCite: '5 U.S.C. 552(a)(6)(A)(i): Saturdays, Sundays and legal public holidays do not count',
    clarification: { mode: 'pause', once: true, cite: '5 U.S.C. 552(a)(6)(A)(ii)(I): one toll while the requester clarifies' },
    fee: { mode: 'pause', cite: '5 U.S.C. 552(a)(6)(A)(ii)(II): tolled while fee assessment is clarified' },
    extensions: [{ kind: 'unusual', label: 'Unusual circumstances', addDays: 10, cite: '5 U.S.C. 552(a)(6)(B)(i): up to 10 more working days' }],
    alreadyPublished: { cite: '5 U.S.C. 552(a)(2)', label: 'Available in the FOIA reading room' },
    repeated: { cite: '5 U.S.C. 552(a)(2)(D)', label: 'Frequently requested records' },
    publishing: { cite: '5 U.S.C. 552(a)(2)(D): post records requested 3 or more times', ruleOfThree: true },
  },
  'de-ifg': {
    id: 'de-ifg',
    short: 'IFG',
    label: 'Germany IFG',
    name: 'Informationsfreiheitsgesetz (Bund)',
    country: 'DE',
    calendar: 'de-federal',
    base: { kind: 'month', months: 1, cite: 'IFG §7(5): spätestens innerhalb eines Monats' },
    workingDayCite: 'A deadline on a weekend or holiday moves to the next working day (§31(3) VwVfG)',
    clarification: { mode: 'none', cite: 'IFG: clarification does not change the one-month deadline here' },
    fee: { mode: 'none', cite: 'IFG fees do not pause this clock' },
    extensions: [],
    alreadyPublished: { cite: 'IFG §9(3)', label: 'Allgemein zugängliche Quellen' },
    repeated: { cite: 'IFG §9(3)', label: 'Bereits verfügbar' },
    publishing: { cite: 'IFG §11 Veröffentlichungspflichten' },
  },
};

export const LAW_IDS = Object.keys(LAWS);
export const DEFAULT_LAW = 'uk-foia';

export function lawOf(id) {
  const law = LAWS[id];
  if (!law) throw Object.assign(new Error(`Unknown law: ${id}`), { user: true });
  return law;
}

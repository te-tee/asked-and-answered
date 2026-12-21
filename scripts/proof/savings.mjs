// What re-answering repeats costs a council, and what reuse could save: an estimate, not a measurement.
//
// Inputs, each from a page in docs/proof or a published source:
//   requests a year     Barnet's requests answered in 2025, the last full year (ontime-results.json)
//   share asked before  the pre-registered estimates, Barnet 35.5% (28.8% to 42.2%), Camden 20.5% (15.6% to 25.9%)
//                       (RESULTS.md, RESULTS-CAMDEN.md)
//   hours a request     5.35, the average for public authorities outside central government (Ipsos MORI for the
//                       Ministry of Justice, 2012); the app's default
//   cost of an hour     £25, the rate the FOI fees regulations set for staff time (SI 2004/3244, reg 4(4))
//   share of time saved the one assumption: nobody has measured it, so it's shown at 25%, 50% and 75%
//
// Run: node scripts/proof/savings.mjs   (writes docs/proof/savings-results.json)
import { readFileSync, writeFileSync } from 'node:fs';

const here = (p) => new URL(`../../docs/proof/${p}`, import.meta.url);
const ontime = JSON.parse(readFileSync(here('ontime-results.json'), 'utf8'));
const year = ontime.years.find((y) => y.year === '2025');

export const INPUTS = {
  requestsPerYear: year.answered,
  year: year.year,
  share: { barnet: { est: 0.355, low: 0.288, high: 0.422 }, camden: { est: 0.205, low: 0.156, high: 0.259 } },
  hoursPerRequest: 5.35,
  poundsPerHour: 25,
  hoursPerWeek: 37,
  timeSaved: [0.25, 0.5, 0.75],
};

const r10 = (x) => Math.round(x / 10) * 10;
const r1k = (x) => Math.round(x / 1000) * 1000;

export function savings(i = INPUTS) {
  const spent = (share, n = i.requestsPerYear) => n * share * i.hoursPerRequest;
  const row = (h) => ({ hours: r10(h), pounds: r1k(h * i.poundsPerHour) });
  const b = i.share.barnet;
  const repeats = spent(b.est);
  return {
    inputs: i,
    barnet: {
      repeatsPerYear: Math.round(i.requestsPerYear * b.est),
      spentOnRepeats: { ...row(repeats), weeks: Math.round(repeats / i.hoursPerWeek) },
      saved: Object.fromEntries(i.timeSaved.map((f) => [`${f * 100}%`, row(repeats * f)])),
      widest: { low: row(spent(b.low) * i.timeSaved[0]), high: row(spent(b.high) * i.timeSaved.at(-1)) },
    },
    per1000: Object.fromEntries(
      Object.entries(i.share).map(([k, s]) => {
        const h = spent(s.est, 1000);
        return [k, { repeats: Math.round(1000 * s.est), spentOnRepeats: row(h), savedAtHalf: row(h / 2) }];
      }),
    ),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = savings();
  writeFileSync(here('savings-results.json'), `${JSON.stringify(out, null, 1)}\n`);
  console.log(JSON.stringify(out, null, 1));
}

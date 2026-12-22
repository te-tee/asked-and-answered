# What repeats cost, and what reuse can give back

**Barnet spends about 4,550 officer hours a year, about £114,000, answering questions it has already answered.**
That's 123 weeks of a 37-hour week: more than two officers doing nothing else all year.

**If reusing the earlier answer saves half the time a repeat takes, Asked & Answered gives Barnet back about 2,270
hours, about £57,000, every year.** Across the whole measured range it's **£23,000 to £101,000 a year**, for one
council.

> **Estimated, not measured.** No council runs the app yet, so these are not realised savings. Every input below is
> measured from Barnet's published log or taken from a published source, except one: how much of a repeat's time
> reuse saves. That one is shown at a quarter, a half and three quarters.

## The range, for Barnet

Requests answered in 2025: 2,395. Share already answered once: 35.5% (95% interval 28.8% to 42.2%), so about 850
repeats a year.

| If reuse saves | Hours a year | Money a year |
| --- | --- | --- |
| A quarter of a repeat's time | 1,140 | £28,000 |
| **Half** | **2,270** | **£57,000** |
| Three quarters | 3,410 | £85,000 |
| Lowest share, a quarter saved | 920 | £23,000 |
| Highest share, three quarters saved | 4,060 | £101,000 |

## For any council, per 1,000 requests

| At the rate measured in | Repeats | Hours spent on them | Money | Back if half is saved |
| --- | --- | --- | --- | --- |
| Barnet (35.5%) | 355 | 1,900 | £47,000 | 950 hours, £24,000 |
| Camden (20.5%) | 205 | 1,100 | £27,000 | 550 hours, £14,000 |

A council that answers 2,000 requests a year doubles these.

## Where each number comes from

| Input | Value | Source |
| --- | --- | --- |
| Requests a year | 2,395 (Barnet, answered in 2025) | [ONTIME.md](ONTIME.md), from Barnet's published log |
| Share answered before | 35.5% Barnet, 20.5% Camden | Pre-registered tests: [RESULTS.md](RESULTS.md), [RESULTS-CAMDEN.md](RESULTS-CAMDEN.md) |
| Officer time a request | 5 hours 21 minutes | Average for public authorities outside central government: Powell et al., Ipsos MORI for the Ministry of Justice, 2012 ([the study](https://www.gov.uk/government/publications/investigative-study-to-inform-the-freedom-of-information-act-post-legislative-review)). A 2010 survey of local government put it higher, at 6.4 hours. The app uses the lower figure. |
| Cost of an hour | £25 | The rate the law sets for FOI staff time: [SI 2004/3244, regulation 4(4)](https://www.legislation.gov.uk/uksi/2004/3244/regulation/4) |
| Time a reuse saves | 25%, 50%, 75% | **Assumed.** Not measured anywhere yet. |

## Why the saving isn't happening today

On Barnet's own log, requests that matched an earlier answer took no less time than new ones: 16 working days at the
median, against 15 ([ONTIME.md](ONTIME.md)). Earlier answers exist but aren't being found in time to reuse. That's the gap the
app closes: it finds the earlier answer the moment the request arrives and drafts the reply from it.

## What would move it

Left out, which would make it higher:
- Requests never sent, because the answer was on the disclosure log or shown on the portal as people typed.
- Internal reviews and complaints avoided by giving the same answer as last time.

Could make it lower:
- Repeats the app misses or suggests wrongly. When it's confident, its suggestion is right about 6 times in 10 on the
  AI model's judging and nearer 9 in 10 on a person's ([PRECISION.md](PRECISION.md), [BLIND.md](BLIND.md)), and an
  officer checks each one. The quarter row is there for a cautious reader.

Run it with `node scripts/proof/savings.mjs`. It reads the measured inputs from this folder and writes
[savings-results.json](savings-results.json). [test/judges.test.js](../../test/judges.test.js) fails if this page
stops matching it.

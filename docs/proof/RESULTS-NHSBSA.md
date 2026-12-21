# A third body, on full text: the NHS Business Services Authority

Barnet and Camden were judged from titles. This test reads the whole request and the whole answer, on a national
body's log, with the method written down first
([PREREGISTRATION-NHSBSA.md](PREREGISTRATION-NHSBSA.md), committed before the replay).

**The result is poor, and this page reports it as it came out.**

## What was run

- **Log:** 2,194 requests from the NHS BSA's disclosure log, September 2023 to December 2026, each with its request
  text and response (Open Government Licence v3.0). The log itself isn't in the repository; every pair links to its
  page on the NHS BSA's site.
- **Replay:** each request from 1 March 2024 on the day it arrived, against only the answers sent before it.
  Not-held answers don't count as answers.
- **Judging:** 60 strong matches drawn with seed 20261221, judged on full text without the score or the label.
  Useful means the earlier response gives the same information, part of it, or the same for an overlapping period.

## Results

| | NHS BSA |
|---|---|
| Requests replayed | 2,022 |
| Strong match (*Answered before* or *Partly answered*) | 366 (18.1%) |
| **Useful, 60 pairs judged on full text** | **13 of 60 (22%; 13% to 34%)** |
| Estimated share already answered once | 3.9% (2.4% to 6.1%) |

## Why so low

- **33 of the 47 misses were the same query for a later period, usually the next month.** "Re-run FOI-02671 for
  February 2025" against the January run. The matcher compared years, not months, so it called these *Answered
  before*. The earlier answer holds another period's figures, so under the rule written down first it is not useful.
- **13 shared a subject but asked something else.** Vaccine damage claims overall against awards after a death; nurse
  vacancies against ward clerk vacancies.
- **1 was refused on cost**, so there was nothing to reuse.

The NHS BSA is not a council. Most of its repeat requests are monthly data extracts, which councils see far less often.

## What changed afterwards (post hoc)

The matcher now reads months as well as years ("October 24 to December 24", "01/03/24 to 31/03/24", "between 1 August
2024 and 6 May 2026"). When both requests name months, the months decide: none in common is *Same question, other
months*, some in common is *Partly answered*.

| | Pre-registered run | With the month check |
|---|---|---|
| Strong match | 366 (18.1%) | 198 (9.8%) |
| Judged pairs still suggested, with the same earlier answer | 60 | 34 |
| **Useful among them** | **13 of 60 (22%)** | **13 of 34 (38%; 24% to 55%)** |
| Useful pairs lost | | 0 of 13 |

19 judged pairs now read *Same question, other months*: the officer sees the earlier query to re-run, not an answer to
reuse. 7 now point to a different earlier request, which nobody judged.

This is not pre-registered, and it is measured on the same 60 pairs that showed the problem, so it flatters the rule.
On Barnet's and Camden's logs it changes two strong matches in 13,396, both for the better, and no judged pair
([PRECISION.md](PRECISION.md), rule 5).

## Caveats

- **One judge.** The AI assistant that built the matcher judged the 60 pairs, as on the council pages, but on full text
  this time. Every verdict is published with its reason.
- **Received dates.** 997 requests carry no received date in the log, so the replay uses publication minus 30 days.
- **Text splitting.** Request and response are split at the log's own markers; 60 of the 2,194 keep some response text.

## Run it

```
node scripts/proof/replay-nhsbsa.mjs nhsbsa-foi-log.json --judged
node scripts/proof/nhsbsa-months.mjs nhsbsa-foi-log.json
```

The first gives the pre-registered figures with the matcher as it was at the replay (commit `912ce2d`); with today's
matcher it draws a different sample. Files: [nhsbsa-results.json](nhsbsa-results.json),
[nhsbsa-sample.csv](nhsbsa-sample.csv) (ids, dates and links), [nhsbsa-judged.csv](nhsbsa-judged.csv) (verdicts and
reasons), [nhsbsa-scored.json](nhsbsa-scored.json) and [nhsbsa-months.json](nhsbsa-months.json).

# Results: does "asked before" happen in real FOI data?

**About one in three.** In the London Borough of Barnet's published log, an estimated **36%** of requests (95%
interval 29% to 42%) asked for information the council had already sent to someone else, judging by the short titles
alone. That is about 730 requests a year. Matching identical titles finds 10%. When the app is confident (match score
0.7 or more), its suggestion was right 62% of the time.

Data: London Borough of Barnet, FOI requests received 2021-26 (10,744 requests, February 2021 to September 2026).
Contains public sector information licensed under the Open Government Licence v3.0. Method, measures and thresholds
were fixed beforehand in [PREREGISTRATION.md](PREREGISTRATION.md), commit `5350966`.

A second council, Camden, replicated the finding at a lower rate: about 20% (16% to 26%). See
[RESULTS-CAMDEN.md](RESULTS-CAMDEN.md).

## Pre-registered result

Run with the code exactly as it was in commit `5350966`. Requests received from 1 April 2022, each matched only
against requests answered before the day it arrived.

| Measure | Result |
|---|---|
| Requests replayed | 9,049 |
| Coverage: an earlier answer suggested as *Asked and answered* or *Partly answered* | 6,298 (69.6%) |
| Baseline coverage, exact title match | 940 (10.4%) |
| Precision on 100 suggestions judged blind to the match score | 51 of 100 (95% interval 41% to 61%) |
| **Estimated share of requests already answered once** | **35.5%** (28.8% to 42.2%) |
| Subjects asked three or more times | 103: **not meaningful**, see below |
| Requests that arrived after their subject's third ask | 6,768: **not meaningful**, see below |
| Round-robins (near-identical within 21 days) | 585 groups, 1,751 requests: overstated, see below |

Since then the app's matcher has become stricter about what it calls *Answered before*: strong matches now cover
58.3% of requests, and on a fresh sample 60% of them were right. See [PRECISION.md](PRECISION.md).

## What the real data showed was wrong

Two measures failed, and we report them as failed rather than quietly replacing them.

- **Repeat subjects chained.** A request joined a subject if it matched *any* request already in it, so "Housing
  data" linked to "Housing repairs data", then "Repairs data", then "Pothole repairs". One subject, "Age Testing of
  Asylum Seekers", swallowed 6,610 of the 10,744 requests. The synthetic demo data was too tidy to show this.
- **Round-robins chained across months.** "No known next of kin" is asked every few weeks; each ask was within 21
  days of the last, so 57 of them became one "round-robin" spanning a year.

Both are fixed (`src/engine/groups.js`): a request now joins a subject or group only if it matches the first request
in it, and a round-robin can't span more than 21 days from its first request. Two tests reproduce the failures
(`test/groups.test.js`). The demo's numbers don't change.

## After the fix (post-hoc, not pre-registered)

| Measure | Result |
|---|---|
| Subjects asked three or more times | 904 |
| Requests that arrived after their subject's third ask | 3,133 of 9,049 (35%) |
| Round-robins | 683 groups, 1,658 requests; the largest is 24 requests about the Barnet FC stadium planning application |
| Most repeated subjects | No known next of kin (47 asks), Business Rates (50), Section 106 (46), Noise complaints (38), Bed and breakfast accommodation (35) |

These cluster counts have not been hand-checked, so read them as indicative.

## How far to trust this

- **Who judged.** The pre-registration said the pairs would be judged by hand. They weren't: the same AI assistant
  that built the matcher judged the 100 pairs, from the two titles and dates only, without seeing the score. Every
  judgement is in [barnet-judged.csv](barnet-judged.csv) so a person can re-judge it. The rule was strict: pairs that
  only share a broad word ("Housing information" and "Housing 2") were judged not useful. A second pass with the same
  rule changed one judgement (#76, "AI in Service Management" against "FOI request: AI", now not useful), which took
  precision from 52 to 51 and the estimate from 36.2% to 35.5%.
- **Titles only.** Barnet publishes a short case label, not the request's text, so the matcher saw a few words per
  request. On full request text, which the app reads in Jira, matching should be more precise.
- **What precision depends on.** Suggestions scoring 0.7 or more were useful 38 times in 61 (62%); below 0.7, 13 in 39 (33%).
  Officers see the score's words on every match, and the app only suggests.
- **Recall isn't measured.** Repeats the matcher missed aren't counted, so 36% is more likely low than high.
- **Encoding.** The file is Latin-1 and the script reads UTF-8; 22 bytes in 10,748 lines (mostly £ signs) read as
  replacement characters. This can't change a match on titles.

## After the pre-registration

These were checked afterwards on the same log, with the same code. They weren't pre-registered, so read them as
exploratory. Re-run them with `node scripts/proof/explore-csv.mjs "FOI requests received 2021-26.csv"`.

| Check | Result |
|---|---|
| Subjects asked 3+ times by a date that were asked again within a year | 71%, 64%, 62% and 59% at four cutoffs from September 2023 to September 2025 |
| Predicting the date of a subject's next ask from its rhythm | right to within 30 days only 10% to 16% of the time, so the app doesn't try |
| How long the 51 requests judged to have a useful earlier answer were open | a median of 18 working days (every request: 16) |

The first row is why the app asks for subjects to be published after their third ask. The second is a feature we
tested and dropped. The third means people waited about three and a half weeks for information the council had
already sent to someone else.

## Re-run it

```
node scripts/proof/replay-csv.mjs "FOI requests received 2021-26.csv" --judged
```

It writes `barnet-results.json`, `barnet-sample.csv` and `barnet-table.md`. The pre-registered run's output is kept
as `barnet-results-preregistered.json`.

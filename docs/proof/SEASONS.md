# Likely soon: requests that come back at the same time every year

**Subjects the rule picked were asked again on time about 2.5 times as often as other subjects.** On Barnet's log,
43% of picked subjects came back within 45 days of the expected date, against 17% of other subjects asked a year
earlier. On Camden's, 29% against 11%. It foresees a small slice of all requests (about 5% at Barnet, 3% at Camden),
but that slice is the part a team can get ahead of: publish this year's figures before the requests arrive.

Data: London Borough of Barnet, FOI requests received 2021-26, and London Borough of Camden, FOI responses 2023
onward. Contains public sector information licensed under the Open Government Licence v3.0. Titles and dates only.

## The rule

`src/engine/seasons.js`, used as written by the Records desk and by the backtest:

1. Take each request received between 309 and 379 days ago, so its anniversary falls between two weeks ago and eight
   weeks from today.
2. Find earlier and later requests on the same subject with the matcher (*Answered before*, *Partly answered* or
   *Other years*; *Related* doesn't count).
3. Pick the subject if one of them came about a year before it (365 days, give or take 45).
4. Skip it if it has already been asked this time round (a request 320 days or more after it).

The numbers (365 ± 45 days, 8 weeks ahead) were fixed before the backtest ran. Before that, an exploratory look with a
looser window (a month either side, over the two years before) gave similar rates; it is not counted here.

## The backtest

`scripts/proof/seasons.mjs`. On the first day of each month, using only requests received before that day, list the
subjects the rule picks. A pick came true if a request on that subject arrived within 45 days of the expected date.
Each subject is scored once, the first month it is picked.

For comparison: every other subject asked in the same window a year earlier, with no ask the year before. Same
matcher, same 45 days, scored once.

| | Barnet (picks made Jan 2023 to May 2026) | Camden (picks made Jan 2025 to Aug 2026) |
|---|---|---|
| Subjects picked | 802 | 264 |
| Came back on time | 341, **43%** (39 to 46%) | 76, **29%** (24 to 35%) |
| Other subjects asked a year earlier | 5,301 | 2,086 |
| Came back on time | 888, **17%** (16 to 18%) | 233, **11%** (10 to 13%) |
| Requests that a pick foresaw | 389 of 7,193 (5%) | 87 of 2,690 (3%) |

Ranges are 95% Wilson intervals. Full numbers and the first twelve picks that came true at each council, unfiltered:
[seasons-results.json](seasons-results.json).

## What this does not show

- **The matcher decides what "the same subject" is.** A strong title match is right about 6 times in 10
  ([PRECISION.md](PRECISION.md)). Wrong matches affect both groups, but some picks and some "came true" are noise: one
  of Barnet's first examples is a food hygiene report for one shop.
- **Camden's log is shorter.** It starts in 2023, so a pick needs asks in two of only three years, and fewer subjects
  qualify.
- **It doesn't say why.** Some subjects follow the financial year or an annual report; others are campaigns that
  repeat. The desk shows the dates so an officer can judge.
- **It is not a forecast of workload.** It names a few subjects worth publishing early, nothing more.
- **The comparison is generous to the rule.** Picked subjects had been asked at least twice; the comparison subjects
  once. Subjects asked more often come back more often whatever the season, so part of the 2.5 times is popularity,
  not timing. The fair test, against subjects asked as often but off their anniversary, hasn't been run, so treat the
  gap as an upper bound. (Found by a reviewer on 20 Dec 2026.)

## In the app

The Records desk shows up to three picks under **Likely soon**: the subject, its last three years in one small chart
(asks at the same time of year line up in a column), when it is expected, and the last answer with a button to publish
it. In the demo, fly-tipping figures were asked in January 2025 and December 2025 and are expected again now.

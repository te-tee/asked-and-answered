# Precision: fewer wrong "answered before" matches

**A strong match is now right about 6 times in 10 on both councils' logs, up from 5 in 10 (Barnet) and under 4 in 10
(Camden).** The cost: about 1 in 10 useful matches is now shown as *Related* instead, and the share of requests with a
strong match falls. The estimate of how many requests were answered before barely moves, because it was always
coverage times precision.

Data: London Borough of Barnet, FOI requests received 2021-26, and London Borough of Camden, FOI responses 2023
onward. Contains public sector information licensed under the Open Government Licence v3.0. Titles only, as in the
earlier tests.

## What changed

When we read the 200 pairs judged earlier ([barnet-judged.csv](barnet-judged.csv), [camden-judged.csv](camden-judged.csv)),
most wrong matches had one thing in common: the two titles shared a single word. "Information regarding housing"
against "Housing 2". "Residential parking" against "Residential parking permits". Three rules came out of that
(`src/engine/matcher.js`, `src/engine/text.js`):

1. **Two shared title words, or near-identical titles.** A match is *Answered before* or *Partly answered* only when
   the titles share two words, or score 0.85 or more ("Potholes" and "Pothole information"). A phrase the matcher
   folds into one concept counts as two words, so "parking tickets" still matches "parking fines". Anything weaker is
   shown as *Related*, for the officer to judge.
2. **One case against a general question is only related.** "Objections to planning application 2024/0030P" is not
   answered by "planning application data". Before, only two different cases were kept apart.
3. **Case numbers and Act names are not years.** "HMOAA/23/67946", "ENF/0673/21" and "Housing Act 2004" no longer
   read as a period, so they no longer push a match into "other years".

## Results

| | Barnet | Camden |
|---|---|---|
| Requests replayed | 9,049 | 4,347 |
| Strong match, before the rules | 6,298 (69.6%) | 2,403 (55.3%) |
| Strong match, after | 5,277 (58.3%) | 2,151 (49.5%) |
| Precision before, earlier 100 judged pairs | 51 of 100 | 37 of 100 |
| Precision after, on those same pairs (tuned on them) | 46 of 76 (61%) | 34 of 87 (39%) |
| Useful pairs in those 100 still strong (recall cost) | 46 of 51 (90%) | 34 of 37 (92%) |
| **Precision after, fresh sample nobody tuned on** | **30 of 50 (60%; 46% to 72%)** | **29 of 50 (58%; 44% to 71%)** |
| Precision after, both samples together | 76 of 126 (60%) | 63 of 137 (46%) |
| Estimated share already answered once (strong share × pooled precision) | 35% | 23% |

The fresh sample used a new seed (20261218) and left out every request in the earlier samples. It is in
[precision-sample.csv](precision-sample.csv); the judgements are in [precision-judged.csv](precision-judged.csv).

## How far to trust this

- **Who judged.** The same AI assistant that built the matcher judged the fresh pairs, from titles and dates only,
  without the score, using the same strict rule as before: a broad shared word ("Recruitment" against
  "Recruitment", "Housing information" against "Housing 2") is not useful; a different case or place is not useful.
  A person can re-judge every row.
- **Camden's two numbers disagree.** On the pairs the rules were tuned on, Camden's precision only rose from 37% to
  39%; on the fresh pairs it was 58%. Fifty pairs is a small sample, so we report both and use the pooled 46%, not the
  fresh 58%.
- **The pre-registered results are unchanged.** [RESULTS.md](RESULTS.md) and [RESULTS-CAMDEN.md](RESULTS-CAMDEN.md)
  report the matcher as it was when the tests were registered. This page is a post-hoc improvement, not a re-run of
  the registered test.
- **Titles only.** In Jira the app also reads the request's text. Precision there wasn't measured.

Run it with `node scripts/proof/precision.mjs barnet.csv camden.csv --judged`.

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
- **A person judged 94 of these pairs blind** ([BLIND.md](BLIND.md)) and called 83 of 94 useful (88%), where the AI
  judge had called 55 of 94 useful (59%). Every disagreement went the same way: the person accepted a specific
  request against a broad earlier title ("CCTV spend" against "CCTV"), which the strict rule turns down. So the
  figures on this page are the strict reading, and probably on the low side. The person is the app's entrant, not an
  outside judge, and took under four minutes for the 100 pairs.
- **A second person and Claude read them too.** A second person called 75 of 86 of those pairs useful (87%). Claude,
  in the app, agreed with the AI judge on 132 of the 154 pairs it could judge from the titles (86%), and couldn't tell
  on 48%. Every reading is looser than the AI judge's, so the figures here stay the strict ones
  ([BLIND.md](BLIND.md), [CLAUDE-CHECK.md](CLAUDE-CHECK.md)).
- **Camden's two numbers disagree.** On the pairs the rules were tuned on, Camden's precision only rose from 37% to
  39%; on the fresh pairs it was 58%. Fifty pairs is a small sample, so we report both and use the pooled 46%, not the
  fresh 58%.
- **The pre-registered results are unchanged.** [RESULTS.md](RESULTS.md) and [RESULTS-CAMDEN.md](RESULTS-CAMDEN.md)
  report the matcher as it was when the tests were registered. This page is a post-hoc improvement, not a re-run of
  the registered test.
- **Titles only.** In Jira the app also reads the request's text. Precision there wasn't measured.

Run it with `node scripts/proof/precision.mjs barnet.csv camden.csv --judged`.

## Addendum, 20 Dec 2026: one broad title word is not enough

Barnet's tallest tower in the city was "Housing": 148 requests, and 145 of them were titles like "Housing
Information" and "Housing data". Those titles share one common word and nothing else, so they were matched to each
other, which is wrong. A fourth rule now handles it:

4. **One common title word on a big titles-only log is only related.** When two titles share exactly one word, that
   word is in more than 1% of a log of 200 or more requests, and neither request has any text of its own, the match
   is shown as *Related*, not strong. In Jira the request's text is read, so there the text decides.

| | Barnet | Camden |
|---|---|---|
| Strong match, after rules 1 to 3 | 5,277 (58.3%) | 2,151 (49.5%) |
| **Strong match, after rule 4** | **5,047 (55.8%)** | **2,126 (48.9%)** |
| Fresh-sample pairs still strong | 45 of 50 | 49 of 50 |
| **Precision on those, after rule 4** | **28 of 45 (62%; 48% to 75%)** | **28 of 49 (57%; 43% to 70%)** |
| Useful fresh pairs the rule dropped | 2 | 1 |

The "Housing" tower now has 4 of its 148 requests lit. The judgements are the same ones as above, made by the same
AI assistant, so the caveats above still hold. Run it with
`node scripts/proof/broad.mjs barnet.csv camden.csv`; the numbers are in [broad-results.json](broad-results.json).

5. **Months decide when both requests name them.** Found on the NHS BSA's log ([RESULTS-NHSBSA.md](RESULTS-NHSBSA.md)),
   where most wrong matches were the same data query for the next month. None in common is *Same question, other
   months*; some in common is *Partly answered*. On these two logs it changes two strong matches, both now *Same
   question, other months*: Barnet's March 2025 list of new business rates accounts against August 2021's (5,046),
   and a Camden vehicle list once matched to housing reviews (2,125). No judged pair changes, so the figures above
   and the city keep the rule-4 counts.

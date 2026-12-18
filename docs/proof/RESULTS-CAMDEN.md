# Results: a second council, Camden

**About one in five.** In the London Borough of Camden's published FOI responses, an estimated **20%** of requests
received from March 2024 (95% interval 16% to 26%) asked for information Camden had already sent to someone else,
judging by the short titles. That is lower than Barnet's 36%, and we report it as measured.

Data: London Borough of Camden, FOI responses from 2023 onward (6,266 published responses). Contains public sector
information licensed under the Open Government Licence v3.0. Method, sample size and seed were written down in
[PREREGISTRATION-CAMDEN.md](PREREGISTRATION-CAMDEN.md) before the replay ran. Full generated table:
[camden-table.md](camden-table.md).

## Pre-registered result

| Measure | Camden | Barnet, for comparison |
|---|---|---|
| Requests replayed | 4,347 | 9,049 |
| Coverage: an earlier answer suggested | 2,403 (55.3%) | 6,298 (69.6%) |
| Baseline coverage, exact title match | 239 (5.5%) | 940 (10.4%) |
| Precision on 100 suggestions judged blind to the match score | 37 of 100 (28% to 47%) | 51 of 100 (41% to 61%) |
| **Estimated share of requests already answered once** | **20.5%** (15.6% to 25.9%) | **35.5%** (28.8% to 42.2%) |
| Round-robins (near-identical within 21 days) | 186 groups, 455 requests | 585 groups, 1,751 requests |

Replaying 6,266 responses took under 3 seconds.

## What it means

- **The problem is real in both councils.** Even at Camden's lower rate, about one request in five could start from
  an answer already sent. Exact title matching finds a quarter of that.
- **Precision is the weak point, and Camden shows it more.** Camden's titles are often generic ("council tax",
  "pension fund", "Special Educational Needs & Disability (SEND) and related matters"), so two requests with the same
  title can ask quite different questions. The app shows matches as suggestions an officer confirms, never as
  answers, and this result is why. A stricter rule added afterwards, two shared title words or near-identical
  titles, raised Camden's precision to 46% across both judged samples: [PRECISION.md](PRECISION.md).
- **Repeat subjects need care.** In the pre-registered run, planning application codes didn't count as words, so
  "the planning application 2025/1375/P" grouped different applications. Treat the 416 repeat subjects as an upper
  bound.

## How it was judged

Each of the 100 sampled pairs showed both titles, both dates and the start of both letters, with no match score. A
pair counted as useful only if the earlier answer asked for the same information, or the same information about an
overlapping place or period; sharing a topic, place or word was not enough. The judge was an AI model, not a records
officer, so the precision row is an estimate of usefulness, not a council's own verdict. The judgements are in
[camden-judged.csv](camden-judged.csv) for anyone to check.

## After the pre-registration

One change came out of reading the pairs. The matcher now reads planning application codes (2024/0030/P) and penalty
charge notice numbers as case references rather than dropping them, and it no longer mistakes "2025/1375/P" for the
year 2025. Two titles that name different cases are now at most *related*. Re-run on both logs, this left coverage
unchanged (2,403 in Camden, 6,298 in Barnet), so the headline numbers above stand; it only stops an officer being told
that a different application is the same question.

## Re-run it

```
node scripts/proof/replay-camden.mjs path/to/camden.csv            # coverage, baseline, sample
node scripts/proof/replay-camden.mjs path/to/camden.csv --judged   # adds precision from camden-judged.csv
```

The CSV is Camden's own published file and isn't kept in this repository.

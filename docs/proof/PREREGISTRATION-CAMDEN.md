# Pre-registration: replicating the Barnet result on a second council (Camden)

Written and committed **before** the Camden data was replayed. The method is Barnet's
([PREREGISTRATION.md](PREREGISTRATION.md)), with the same matcher and thresholds, frozen at the commit that adds this
file. Only the column mapping below is new. Anything changed after the first run is reported as post-hoc, beside the
pre-registered result, never in its place.

## Question

Does the Barnet finding (about a third of requests had been answered before) hold at a second council, with the same
code and no tuning?

## Data

- **Source:** London Borough of Camden, "Camden Freedom Of Information Responses Search" on Camden Open Data
  (dataset fkj6-gqb4), filtered to responses dated 2023 onward so the file fits an upload: 6,265 rows.
- **Licence:** Open Government Licence v3.0. Attribution: *Contains public sector information licensed under the Open
  Government Licence v3.0. Source: London Borough of Camden.*
- **Fields used:** Identifier, Document Date (the response date), Document Title (a short subject), Document Text (the
  response letter, which quotes the request).
- **What we saw before writing this:** the header, the first 12 rows, the row count, the date range of Document Date
  and how often the letter states the request's date. Nothing was matched or counted.

## Mapping

- Every row is a published response, so every row is an **answered** request, answered on its Document Date.
- **Received** is the date in the letter's first sentence ("Thank you for your request for information dated …", as
  dd/mm/yyyy or "12 September 2025"). If no date is found, or it is after the response date or more than 365 days
  before it, the row is kept as an earlier answer but left out of the measures.
- **Title** is Document Title. The primary run matches on titles only, as Barnet did, so the two results compare.

## Method

The as-of replay in `src/engine/replay.js`, run by `scripts/proof/replay-camden.mjs`. For each request, only responses
dated strictly before the day it was received can be suggested. Thresholds: same 0.5, period 0.42, related 0.22;
round-robin 0.62 within 21 days.

## Measures (fixed now)

1. **Coverage:** share of requests received from 1 March 2024 (so each has at least 14 months of responses behind it,
   as Barnet had) whose best earlier answer is labelled *Asked and answered* or *Partly answered*.
2. **Precision:** 100 of those suggestions, sampled with the seeded shuffle and seed 20261222, judged with Barnet's rule.
3. **Estimated re-asked share:** coverage × precision, with the 95% Wilson interval of precision applied.
4. **Baseline:** exact title matching, as for Barnet.
5. **Rule of three** and **round-robins**, as for Barnet.

## Judging rule

Barnet's rule: *would the earlier answer help an officer answer the new request?* **Useful** = it asks for the same
information, or the same information about an overlapping place or period. **Not useful** = it only shares a topic,
place or word. The judge sees both titles, both dates and the first 400 characters of each letter after its greeting
(which quote the request), never the score or the label.

The judge is again the AI assistant that built the matcher, and every judgement goes in
`docs/proof/camden-judged.csv` so a person can check each one.

## What we will say, whatever the result

The estimated share with its interval, beside Barnet's, even if it is lower. A post-hoc run on the full letter text is
allowed, labelled as post-hoc and kept out of the headline.

## Known in advance

- Camden publishes its responses, so a repeat here was asked even though the earlier answer was public. That makes this
  a test of the portal's "search our published answers first" as much as of the desk.
- The log starts at January 2023, so requests in early 2024 have less history behind them than later ones.

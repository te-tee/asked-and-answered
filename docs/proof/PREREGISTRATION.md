# Pre-registration: does "asked before" happen in real FOI data?

Written and committed **before** the real data was run. The commit that adds this file fixes the method, the matcher
thresholds and the measures. Anything changed after the first run is reported separately as post-hoc, next to the
pre-registered result, never in its place.

## Question

How often does a public body receive a freedom of information request for something it has already answered, and
how well does Asked & Answered find the earlier answer on the day the new request arrives?

## Data

- **Source:** London Borough of Barnet, "Freedom of Information Requests" on Barnet Open Data, file
  "FOI requests received 2021-26" (CSV). All FOIA and EIR requests the council recorded from April 2021.
- **Licence:** Open Government Licence v3.0. Attribution: *Contains public sector information licensed under the Open
  Government Licence v3.0. Source: London Borough of Barnet.*
- **Fields used:** case number, date received, date completed, status, case label (a short title the council gives
  each request). Not used: directorate, team, requester category, internal review fields.
- **What we saw before writing this:** the dataset page (title, licence, size, date range) and the header with the
  first 15 rows. Nothing was matched or counted.
- **Limitation known in advance:** the case label is a short title, not the request's full text, and rarely names
  years. Matching on titles alone should find fewer matches than matching on full requests, so the measures below
  are expected to *understate* what the app does with real request text.

## Mapping

- A request counts as **answered** on its date completed when its status says information was sent ("All
  information sent", "Some information sent ..."). "Information not held", refusals and withdrawals are not answers
  to reuse. Requests with no date completed are open.
- Duplicate case numbers keep the first row.

## Method: the as-of replay

Requests are processed in the order received. For each request, the matcher may only see requests **answered before
the day it was received** (date completed strictly earlier). Word weights (IDF) are computed once from every case
label; they carry no information about answers. Matcher, thresholds and round-robin settings are the ones in this
commit (`src/engine/matcher.js`: same 0.5, period 0.42, related 0.22; round-robin 0.62 within 21 days). Code:
`src/engine/replay.js`, run by `scripts/proof/replay-csv.mjs`.

## Measures (fixed now)

1. **Coverage:** share of requests (received from 1 April 2022, so every request has at least a year of history)
   whose best earlier answer is labelled *Asked and answered* or *Partly answered*.
2. **Precision:** a random sample of 100 of those suggestions (seeded shuffle, seed 20261222) is judged by hand
   with the rule below. Precision = useful / 100, reported with a 95% Wilson interval.
3. **Estimated re-asked share:** coverage × precision, reported with the same interval applied.
4. **Baseline:** the same replay with exact title matching (lower case, punctuation and the words "freedom of
   information request" removed). Its coverage is reported beside ours.
5. **Rule of three:** number of subjects asked three or more times, and the number of requests that arrived after a
   subject's third ask (the ones a published answer could have deflected).
6. **Round-robins:** groups of near-identical requests within 21 days, and the requests in them.

## Judging rule

For each sampled pair (new request title, earlier answered request title, both dates), the judge answers one
question: *would the earlier answer help an officer answer the new request?* **Useful** = it asks for the same
information, or for the same information about an overlapping place or period. **Not useful** = it only shares a
topic, place or word. The judge sees the two titles and dates, not the score or the label. Judgements are kept in
`docs/proof/barnet-judged.csv` so anyone can re-judge them.

The judge is the same AI assistant that built the matcher. That is a weakness: the judged file is published so a
person can check every line, and the page reports who judged.

## What we will say, whatever the result

The headline is the estimated re-asked share with its interval and the sample size, the baseline beside it, and the
limitation above. No percentage goes into the demo video unless it comes from this run.

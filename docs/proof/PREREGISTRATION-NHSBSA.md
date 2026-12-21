# Pre-registration: a third body, judged on full text (NHS Business Services Authority)

Written and committed **before** the NHS BSA log was replayed. The matcher and thresholds are frozen at the commit that
adds this file. Anything changed after the first run is reported as post-hoc, beside the pre-registered result, never
in its place.

## Question

On a different kind of public body, and judged on the full text of each request and the earlier answer rather than
on titles, how often is a strong match from the app right?

## Data

- **Source:** NHS Business Services Authority, Freedom of Information Disclosure Log on its Open Data Portal, every
  dataset in the log as listed on 21 Dec 2026: 2,195 published responses, the first dated 19 Sep 2023.
- **Licence:** mostly Open Government Licence v3.0; some entries say v2.0 and 41 say none. Attribution: *Contains
  public sector information licensed under the Open Government Licence. Source: NHS Business Services Authority.* The
  log itself isn't committed; only derived ids, dates, short summaries and our judgements are.
- **Fields used:** the dataset name (the FOI reference), its creation date (the publication date) and its notes, which
  hold the request and the response together, as Markdown or HTML.
- **What we saw before writing this:** the field names, the count, the date range, how the notes begin, and five
  entries picked at random. Nothing was matched or counted.

## Mapping

- **Request text:** the notes with HTML and Markdown removed, up to where the response starts: a "Response" heading,
  "received your request on", "I can confirm that the NHSBSA" or "We have handled your request", whichever comes first.
  The lead words "Thank you for your request for information about the following", "Request" and "You asked us" are
  dropped.
- **Earlier answer's text:** the rest of the notes, used only to judge, never to match.
- **Received:** the date in "received your request on 7 May 2025" when the notes give one; otherwise 30 days before
  publication. A request counts only earlier answers published before the day it was received.
- **Answered:** the publication date. An answer that says the information isn't held ("does not hold", "do not hold",
  "not held") isn't offered as an earlier answer, as in the app.
- **Summary:** the NHS BSA log has no subject titles, and in Jira every request has one. Each request gets a summary
  made from the first sentence of its request text by the app's own subject cleaner (`cleanSubject`), cut to 12 words.

## Method

The as-of replay in `src/engine/replay.js`, run by `scripts/proof/replay-nhsbsa.mjs`, with the request text as the
request's text, as in Jira.

## Measures (fixed now)

1. **Coverage:** the share of requests received from 1 Mar 2024 (so each has at least five months of answers behind
   it) whose best earlier answer is *Asked and answered* or *Partly answered*.
2. **Precision on full text:** 60 of those suggestions, sampled with the seeded shuffle and seed 20261221, each judged
   from the full new request and the earlier request and its full response.
3. **Estimated re-asked share:** coverage × precision, with the 95% Wilson interval of precision applied.

## Judging rule

*Would the earlier answer help an officer answer the new request?* **Useful** = the earlier response gives the same
information the new request asks for, or part of it, or the same information for an overlapping period. **Not
useful** = it only shares a topic. The judge reads both requests and the earlier response, never the score or the
label.

The judge is again the AI assistant that built the matcher, and every judgement goes in
`docs/proof/nhsbsa-judged.csv` with a reason, so a person can check each one.

## What we will say, whatever the result

The precision with its interval, beside the title-only figures from Barnet and Camden, even if it is lower.

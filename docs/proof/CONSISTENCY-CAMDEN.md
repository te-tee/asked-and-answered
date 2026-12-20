# Refusing what was released before: Camden, exploratory

This is **not** part of the pre-registered replication ([PREREGISTRATION-CAMDEN.md](PREREGISTRATION-CAMDEN.md)). It
asks a second question of the same public log, with the product's own check (`src/engine/consistency.js`), after the
pre-registered results were in. Treat its numbers as exploratory.

## The question

In Camden's real log, when a request was refused on cost (FOIA section 12), how often had the council already
released the same information in an earlier answer, sent before the new request arrived?

Information released under FOI is released to anyone who asks, so a cost refusal of something already found and sent
is hard to defend. The consistency check warns an officer before they record such a refusal.

## Method, fixed before judging

1. Each letter's outcome is read from Camden's standard wording (`outcomeOfLetter` in
   `scripts/proof/consistency-camden.mjs`): cost refusal if the letter cites section 12, the cost of compliance or the
   appropriate limit and refuses; otherwise "neither confirm nor deny" and whole withholding count as refused,
   "withholding some" or "holds some" as part released, "does not hold" as not held, and "holds the information
   requested" as released.
2. The pre-registered replay finds each request's best earlier match, answered before it arrived (titles only,
   unchanged matcher).
3. The product's check runs on the request's outcome against that match. A cost refusal is flagged when the match is
   "Answered before" or "Partly answered" and the earlier answer released or part released.
4. A seeded sample of 40 flagged cost refusals (seed 20261218) is judged from the letters, in
   `consistency-sample.csv`: the new letter's start, the passage where it applies the cost limit, and the start of the
   earlier letter.

**The judging rule.** Mark `yes` only when the earlier letter, as shown, released information that covers most of what
the later letter refused on cost: the same measure about the same subject, for an overlapping period. Mark `no` when
the cost-refused part asks for something the earlier answer did not give (another measure, a finer breakdown, a
period with no overlap), when the earlier answer did not in fact release it, or when the excerpts don't show enough to
tell. Unclear counts as `no`.

The same caveat as the replication applies: the judge is the AI that built the product, reading excerpts, not an FOI
officer. A second, human reader would make the number stronger.

## Results

Run with `node scripts/proof/consistency-camden.mjs camden.csv --judged` (the CSV is Camden's published log; it isn't
in this repository).

| | |
|---|---|
| Requests reported (from 1 March 2024) | 4,347 |
| Refused on cost | 480 |
| Cost refusals whose best earlier match had released information | 253 |
| Of a seeded sample of 40 of those, judged a contradiction | **0** (95% CI 0% to 8.8%) |

**None of the 40 contradicted an earlier answer.** Each cost refusal asked for something the earlier answer had not
given: a finer breakdown (by firm, by ethnicity, by month), other years, or a different measure on the same subject.
The closest case (#38) refused five questions on temporary accommodation, one of which, total spend for two of the
three years asked, had been released a year earlier. In one case (#8) the outcome was misread: the cost wording was
the requester's own. Notes are in `consistency-judged.csv`.

So on a well-run log, matching on the subject alone finds look-alikes, not contradictions. That changed the product:

- **Red, "released before"**, only when the earlier answer is the same question **about the same years**. On Camden's
  whole log that fired 3 times in 4,347 requests. We read all three; none was a contradiction either (two matched on
  a year inside a reference code, "SC/2023/09"; one on "2014" in an Act's name).
- **Amber, a check**, for the rest: "Check what this request asks that FOI-17 didn't. If it is the same information, it
  was released then, when finding it fitted within the cost limit." It names the earlier answer so the officer can look before refusing.

What this does **not** show: that the check catches real contradictions. Camden's refusals were consistent in this
sample, so there was nothing to catch. The demo seeds one (FOI-36, interpreter costs) to show what it looks like.

Contains public sector information licensed under the Open Government Licence v3.0 (London Borough of Camden).

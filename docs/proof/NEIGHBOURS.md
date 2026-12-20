# Had a neighbour already answered it?

Exploratory, not pre-registered. Run after the two replications, to see whether other councils' published answers are
worth showing on a request.

## Question

When a request reached Barnet, had Camden already answered the same question? Journalists and campaigners often send
one request to every council, so a neighbour's answer, sent first, shows how someone else handled it: what they
released, what they refused and on which exemption.

## Method

- Barnet's log (titles, dates received, outcomes) and Camden's published responses (titles, response dates), both
  under the Open Government Licence v3.0.
- Each Barnet request received from 2024-01-03 (a year after Camden's first response) was matched with the product's
  own matcher against Camden responses sent **before** the Barnet request arrived. The reverse was run too.
- Titles only: Barnet's log has no request text, and Camden's titles are short. That makes topic matches easy and
  "same information" hard to tell, so a sample was judged pair by pair.
- Judging rule: **yes** if the two titles plainly ask for the same kind of information on the same subject, so
  Camden's answer would show a Barnet officer what to release or refuse. A named contract against "contracts" in
  general, or two different services, is **no**. 40 pairs, seeded sample (seed 20261219). One judge: the AI assistant that built the matcher, as in RESULTS.md.

Script: `scripts/proof/neighbours.mjs`. Sample and judgements: `neighbours-sample.csv`, `neighbours-judged.csv`
(column `same_information`, with a note on each no). Counts: `neighbours-results.json`.

## Results

| | Requests | Matcher says same or partly the same | Judged same information | Estimate |
|---|---|---|---|---|
| Barnet asked, Camden had answered | 6,087 | 3,102 (51%) | 18 of 40 (45.0%, 95% CI 30.7% to 60.2%) | **about 22.9%** (15.7% to 30.7%) |
| Camden asked, Barnet had answered | 6,066 | 3,201 (52.8%) | not judged | |

So with one neighbour, roughly one Barnet request in five had already been answered next door, on titles alone.

## What this does and doesn't show

- On titles the matcher is too generous across councils: fewer than half of its "same" pairs held up. Inside one
  council's log it did better (see RESULTS.md), because the same team writes titles the same way. The product shows
  other councils' answers as guidance in their own section, never as an answer to draft from.
- Measured before the stricter matching rule in [PRECISION.md](PRECISION.md), which now also applies to other
  councils' answers; the app shows fewer of the weak cross-council pairs than this test counted.
- One judge, the AI assistant that built the matcher, and no second rater. Treat the estimate as a first look.
- One neighbour. London has 33 boroughs; with more logs the share should rise, but that wasn't measured.
- The yes pairs were mostly round-robin subjects: potholes, NNDR property lists, home education, SEND transport,
  short-term lets, children's homes, sickness absence, fly-tipping.

Contains public sector information licensed under the Open Government Licence v3.0 (London Borough of Barnet, London
Borough of Camden).

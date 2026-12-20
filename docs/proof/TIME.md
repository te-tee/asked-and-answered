# Time: Barnet answers more requests each year, and answers repeats as slowly as new ones

**As Barnet's requests more than doubled, its on-time rate fell from 96.7% (2022) to 91.4% (2025), from the ICO's
"Good" band to "Adequate".** Requests that matched an earlier answer took as long as new ones: a median of 16 working
days each. The answer already existed; nobody found it in time to reuse it.

Data: London Borough of Barnet, FOI requests received 2021-26, its own "date due" and "date completed" columns.
Contains public sector information licensed under the Open Government Licence v3.0.
Script: [`scripts/proof/time.mjs`](../../scripts/proof/time.mjs), results in [time-results.json](time-results.json).

**Post hoc.** This was written after the pre-registered tests, to describe the workload. It grades nothing, and it
was not registered before it ran.

## On time, by Barnet's own due dates

| Year answered | Requests answered | On time | ICO band | At most, if matched repeats had been reused |
| --- | --- | --- | --- | --- |
| 2022 (from April) | 1,077 | 96.7% | Good | 97.9% |
| 2023 | 1,778 | 94.2% | Adequate | 96.0% |
| 2024 | 1,947 | 93.1% | Adequate | 95.6% |
| 2025 | 2,380 | 91.4% | Adequate | 94.7% |
| 2026 (to September) | 1,858 | 92.3% | Adequate | 95.5% |

The last column is an upper bound. It assumes every late request the app matched to an earlier answer had gone out on
time, scaled by how often a strong match is right (6 in 10, [PRECISION.md](PRECISION.md)). Reuse isn't instant, and
not every late reply is late for want of an answer.

## Repeats aren't faster

| | Answered | Late | Median working days |
| --- | --- | --- | --- |
| Matched an earlier answer the day it arrived | 5,272 | 381 (7.2%) | 16 |
| No earlier answer | 3,768 | 239 (6.3%) | 16 |

If earlier answers were being found and reused, repeats would be quicker than new requests. They aren't.

## How far to trust this

- The matched group is the app's suggestions, which are right about 6 times in 10, so it mixes true repeats with
  look-alikes. The point stands for the true ones only if they behave like the rest of the group.
- Barnet's due dates are the council's own, so extensions and clarifications are already in them.

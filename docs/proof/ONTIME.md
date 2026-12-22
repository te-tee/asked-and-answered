# How often Barnet answers on time

Data: London Borough of Barnet, FOI requests received 2021-26 (10,744 requests, February 2021 to September 2026).
Contains public sector information licensed under the Open Government Licence v3.0.

Rule: a request is on time when its **Date completed** is on or before its **Date due**, the council's own due date.
The log lists four cases twice; each is counted once. Requests with any of the three dates missing are left out (9 of
10,744).

| Year received | Answered | On time | Share |
|---|---|---|---|
| 2021 | 1,250 | 1,211 | 96.9% |
| 2022 | 1,615 | 1,549 | 95.9% |
| 2023 | 1,782 | 1,675 | 94.0% |
| 2024 | 1,982 | 1,833 | 92.5% |
| 2025 | 2,395 | 2,195 | 91.6% |
| 2026 (to September) | 1,711 | 1,595 | 93.2% |
| **All** | **10,735** | **10,058** | **93.7%** |

**What it says.** Barnet answers most requests on time, but as the number of requests almost doubled between 2021 and
2025, the on-time share fell from 96.9% to 91.6%, close to the 90% the Information Commissioner's Office expects. The
[pre-registered test](RESULTS.md) found about 36% of those requests had been answered before. Time saved on repeats is
time for the rest.

**How far to trust it.** The due dates are the council's own; we didn't recompute them. A request that was paused (for
clarification, say) may show a later due date. The log doesn't say why a request was late.

Run it with `node scripts/proof/ontime.mjs barnet.csv`; the counts are in [ontime-results.json](ontime-results.json).

## Repeats aren't faster

Post hoc, from the same log (requests received from April 2022, replayed with the app's matcher). Requests that
matched an earlier answer the day they arrived took no less time than new ones:

| | Answered | Late | Median working days |
| --- | --- | --- | --- |
| Matched an earlier answer the day it arrived | 5,042 | 375 (7.4%) | 16 |
| No earlier answer | 3,998 | 245 (6.1%) | 15 |

If earlier answers were being found and reused, repeats would be quicker. The matched group is the app's suggestions
(right about 6 times in 10), so it mixes true repeats with look-alikes. Script:
[`scripts/proof/time.mjs`](../../scripts/proof/time.mjs), results in [time-results.json](time-results.json).

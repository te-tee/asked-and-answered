# Every number, in one table

All from two councils' and one national body's published FOI logs (Open Government Licence v3.0). Each row links the page with its method,
its script and its caveats.

| What | Number | Who judged | Page |
|---|---|---|---|
| Barnet requests that had been answered before (pre-registered) | **36%** (29% to 42%) | AI model | [RESULTS.md](RESULTS.md) |
| The same, from identical titles alone | 10% | No judging | [RESULTS.md](RESULTS.md) |
| Camden requests that had been answered before (pre-registered) | **20%** (16% to 26%) | AI model | [RESULTS-CAMDEN.md](RESULTS-CAMDEN.md) |
| Strong matches right, fresh sample, matcher as it is now | **62%** Barnet (28 of 45), **57%** Camden (28 of 49) | AI model | [PRECISION.md](PRECISION.md) |
| The same kind of pairs, as a person judged 94 of them blind | **88%** (83 of 94), against **59%** from the AI model on the same pairs | A person | [BLIND.md](BLIND.md) |
| The same 100 pairs, a second person | **87%** (75 of 86) | A person | [BLIND.md](BLIND.md) |
| Published pairs where Claude, in the app, agrees with the AI model | **86%** (132 of 154), unclear on **48%** | AI model | [CLAUDE-CHECK.md](CLAUDE-CHECK.md) |
| Matches Claude also backs that the AI model judged right | **82%** (99 of 121) | AI model | [CLAUDE-CHECK.md](CLAUDE-CHECK.md) |
| NHS BSA strong matches useful, judged on full text (pre-registered) | **22%** (13 of 60; 13% to 34%); **38%** (13 of 34) with the month check, post hoc | AI model | [RESULTS-NHSBSA.md](RESULTS-NHSBSA.md) |
| Barnet requests the app suggests an earlier answer for | **5,047 of 9,049** (56%) | No judging | [PRECISION.md](PRECISION.md) |
| Barnet requests a neighbouring council had answered | **22.9%** (15.7% to 30.7%) | AI model | [NEIGHBOURS.md](NEIGHBOURS.md) |
| Refusals that contradicted an earlier release | **0 of 40** | AI model | [CONSISTENCY-CAMDEN.md](CONSISTENCY-CAMDEN.md) |
| "Likely soon" subjects that came back on time, against others | **43%** against **17%** (Barnet) | No judging | [SEASONS.md](SEASONS.md) |
| Barnet requests answered on time | **93.7%**, falling from 96.9% (2021) to 91.6% (2025) | No judging | [ONTIME.md](ONTIME.md) |

**Who judged.** "AI model" means the AI assistant that built the matcher judged a sample from titles and dates, without
the score. That is a weakness, so every judged pair is published, and [BLIND.md](BLIND.md) had a person judge 100 of
them blind, with what we would report written down first. A second person judged the same 100, and Claude in the app checked all 300. Each
called more pairs useful than the AI model did, never fewer, so we quote the AI model's stricter figures and show the
others beside them. "No judging" rows are counts straight from the logs.

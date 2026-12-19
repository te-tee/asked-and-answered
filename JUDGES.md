# For judges

**Asked & Answered** finds the freedom of information request a council has already answered, the day a new one
arrives, and drafts the reply from the earlier answer. An officer checks and sends it. On two London councils' real
logs, about a third (Barnet) and a fifth (Camden) of requests had been answered before.

## Three minutes, nothing to install

Open the [browser sandbox](https://te-tee.github.io/asked-and-answered/). It runs the app's real code against an
in-memory Jira, and a guided tour starts by itself: it lights one part at a time and asks you to press the real
buttons. Pick a chapter from its first card if you have less time.

| Time | Chapter | What to look for |
| --- | --- | --- |
| 0:00 | The desk | 17 of 22 open requests can reuse an earlier answer. **Draft all 6**, then **Publish next**. |
| 0:45 | A request | The AI check ticks off each thing asked against the earlier answer; the privacy check stops a staff name before sending. |
| 1:30 | The year | The repeat map, then **City** and **Barnet's real log**: 9,049 real requests as a city. Click a tower. |
| 2:15 | Deadlines, the public, Rovo | Rated with the regulator's bands; published answers shown as the public types; the Rovo agent. |
| 2:45 | Your own log | Drop in any council's CSV export: the file never leaves the page. |

On a real site, the loader in Settings builds the same demo, and **Check this site** shows each part working in about a
minute. The full walkthrough is in the [README](README.md#test-it-as-a-judge).

## The five criteria, and where each shows

| Criterion | Where to look |
| --- | --- |
| Technical implementation | One Forge app on Jira Service Management and Confluence: request panel, records desk, portal panels, an arrival trigger, a Rovo agent with 12 actions, an MCP server and a Teamwork Graph connector ([manifest.yml](manifest.yml)). The matching engine is plain JavaScript in [src/engine](src/engine), shared with the UI and the sandbox. `npm test` runs every check with no site. |
| Design | Atlassian Design System tokens, light and dark, with no automated accessibility issues (axe) on the 16 main screens in either theme. The desk opens on one number and one button. |
| Potential impact | Every UK council answers FOI requests under a 20-working-day legal deadline. The numbers below come from real councils' logs, and each method was written down before it was run. |
| Innovation | Each request is replayed on the day it arrived, with only the answers given before it, so the app can't learn from the future. "Likely soon" foresees subjects that come back each year. The Repeat City makes a council's whole log visible at once. |
| Presentation | The sandbox tour above, the [demo script](docs/DEMO_SCRIPT.md) and this page. |

## Every number, and where it comes from

| Claim | Number | Proof |
| --- | --- | --- |
| Barnet requests answered before (pre-registered) | **36%** (29% to 42%) | [RESULTS.md](docs/proof/RESULTS.md) |
| Camden requests answered before (pre-registered) | **20%** (16% to 26%) | [RESULTS-CAMDEN.md](docs/proof/RESULTS-CAMDEN.md) |
| Strong matches right, on a fresh sample nobody tuned on | **30 of 50** Barnet, **29 of 50** Camden | [PRECISION.md](docs/proof/PRECISION.md) |
| Barnet requests the app suggests an earlier answer for (the city) | **5,277 of 9,049** | [PRECISION.md](docs/proof/PRECISION.md) |
| Barnet requests a neighbouring council had answered | **22.9%** (15.7% to 30.7%) | [NEIGHBOURS.md](docs/proof/NEIGHBOURS.md) |
| Refusals that contradicted an earlier release | **0 of 40** | [CONSISTENCY-CAMDEN.md](docs/proof/CONSISTENCY-CAMDEN.md) |
| "Likely soon" picks that came back on time, against other subjects | **43%** against **17%** (Barnet) | [SEASONS.md](docs/proof/SEASONS.md) |

Every sample and every judgement is in [docs/proof](docs/proof), with the script that made it. The app suggests and an
officer decides: 58% suggested at Barnet against 36% checked by hand is that gap, said openly in the app.
[test/judges.test.js](test/judges.test.js) fails if any number on this page stops matching its proof file.

## Bonus categories

- **Rovo agent:** the Records Officer ([manifest.yml](manifest.yml), `rovo:agent`) reads deadlines and earlier answers
  and saves nothing until the officer says yes.
- **MCP:** the same twelve tools as a Forge MCP server (`rovo:mcp`). Like the agent, it never sends or publishes;
  connecting from Claude Code is in the [README](README.md#deploy).
- **Teamwork Graph:** a connector sends other councils' published answers to Teamwork Graph, so Rovo Search and Rovo
  Chat can find how any council answered a question ([src/graph.js](src/graph.js)). An org admin connects it once in
  Atlassian Administration, under Connected apps, Asked & Answered, Connections.

## Seen live, and built and tested

| Part | Where it has run |
| --- | --- |
| Records desk, request panel, drafting, privacy check, portal panels, arrival trigger | Deployed and checked on a developer site, 16 Dec 2026 |
| MCP server | Connected from Claude Code to the demo site |
| Repeat map and city, guided tour, "Likely soon", round-robins | Built and tested; runs in the sandbox |
| Teamwork Graph connector | Built and tested against a stand-in, and checked with Forge's manifest validator; not yet seen live |

## Limits, said plainly

- Matching reads titles and the request text. It suggests; it never sends anything on its own.
- The AI parts run on Claude through Forge LLMs, on Atlassian. Nothing is sent outside Atlassian.
- Wrenmouth City Council and everyone in it are fictional. Barnet's and Camden's figures come from their published
  logs under the Open Government Licence v3.0.

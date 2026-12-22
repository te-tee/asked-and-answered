# For judges

**Asked & Answered** spots a freedom of information request that has been answered before, question by question, the
moment it lands. It drafts the reply, leaves the officer only what's new, and sends what's new to the right team. On
two London councils' real logs, about a third (Barnet) and a fifth (Camden) of requests had been answered before.

**[Watch the video](https://youtu.be/lR1rg25mGbc)** (4:22, with subtitles and chapters).

## Three minutes, nothing to install

The [browser sandbox](https://te-tee.github.io/asked-and-answered/) runs the app's real code against an in-memory
Jira. A guided tour starts by itself and asks you to press the real buttons.

| Time | Chapter | What to look for |
| --- | --- | --- |
| 0:00 | A real council | **Barnet's real log** as a city: 9,049 real requests. **Play the years**, then try to stump Barnet below it. |
| 0:40 | Into the work | Back on the demo council, click the tallest tower, then **Answer FOI-71**: 2 of 4 parts are new, so **Ask the teams**. Then a request whose 5 parts were all answered before: **Draft answer**, then **Use the demo’s file**: a hidden sheet stops it. |
| 1:40 | The desk | 17 of 22 open requests can reuse an earlier answer. **Draft all**. |
| 2:10 | The public, Rovo | Published answers shown as the public types, question by question; the Records Officer agent. |

## On your own site (10 minutes)

**You need** Jira Service Management, Confluence and **Rovo** (look for **Ask Rovo** at the top right of Jira), as an
organization admin. A [Forge demo site](https://developer.atlassian.com/platform/forge/provision-a-demo-development-site/)
has all three. On a free developer site Rovo is off: everything works except the agent and Rovo search.

1. **Install.** Open the [installation link](https://developer.atlassian.com/console/install/a6042d97-4407-4bbe-9670-d4ad8e6abf1e?signature=AYABeBq8jL1eh33wXbo1mfjZCWkAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB0UyTkIzON32efzm5wIzabAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDB44W%2B3PFwvh8hoSdwIBEIA7GApsNhSKTv6r%2FUBoQ42hEORmH61xfMKUmxCbIwbbYFf3ulqSPbU3JgE%2F2Fv%2FnxHM7OmhsO9LwL8n%2BAIAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEv8x6fojW4VF%2B3srx8D3P0AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM54q0mFaGYujjrUD4AgEQgDtYdu5sglNxOtTHJfr%2F7X%2BoyjEgWtQPEcHbJeUZmuewMLgKC0EyF0RU6uxrQZ2DXzgg0YPT6QOR9kQHRQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAZp8Aqr4MNqiV0DI5%2FP0BKkAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwKBOjlW9a3yfMjdXACARCAO0R9KWcpTiwUAm2zyMgBMFBz8u30v85s%2F1ShH3ig%2BNMPPb%2FhfaEku3oFGgLu3opI6QosnXo%2FA7Jpubn3AgAAAAAMAAAQAAAAAAAAAAAAAAAAACA20%2BQIW%2Fq%2BM7IFvhRNben%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI4zDcC58KXuf1l0GnGZ6UC53VmitBLwgVaJBt5qFPfoImUgtWadWo51k%2BbJipMW%2BTZLFYCFpfIzRd3XYZ58swFHq8%3D&product=confluence&product=jira), press **Get app** and choose your site. It installs on Jira and
   Confluence.
2. **Load the demo.** Jira **Settings > Apps > Asked & Answered > Load the demo** (3 minutes): a fictional council
   with 82 requests and a disclosure log. If a step stops on a brief Atlassian error, press **Continue loading**.
3. **Check it.** **Run the check**, below the demo: expect **10 of 10 passed** in about a minute.
4. **Try it.** Start with the three requests the loader names, or the [nine-step walkthrough](README.md#test-it-as-a-judge).
5. **Bonus parts.** In [Atlassian Administration](https://admin.atlassian.com) > **Apps > Sites** > your site >
   **Connected apps**, Asked and Answered is listed twice (Jira and Confluence). That's normal.
   - **Rovo agent:** nothing to switch on. In **Ask Rovo**, choose **Records Officer** (listed once per install) and ask
     "What's due this week, and what's been asked before?" It saves nothing until the officer says yes.
   - **MCP:** on **both** rows, **View app details > Tools > Enable tools**. Then
     `claude mcp add --transport http asked-answered https://mcp.atlassian.com/forge/a6042d97-4407-4bbe-9670-d4ad8e6abf1e`,
     `/mcp` to sign in, and ask "What's due this week in FOI?" The same twelve tools as the agent; it never sends or
     publishes.
   - **Teamwork Graph:** on either row, **View app details > Connections > Connect** on **Published FOI answers**.
     Other councils' published answers go to Teamwork Graph ([src/graph.js](src/graph.js)). When the app's Settings
     says "Search index: ready" (about 5 minutes), search Rovo for "pothole compensation": Ashmere's answer comes up
     under **Published FOI answers**.

## The five criteria, and where each shows

| Criterion | Where to look |
| --- | --- |
| Technical implementation | One Forge app on Jira Service Management and Confluence: request panel, records desk, portal panels, an arrival trigger, a Rovo agent with 12 actions, an MCP server and a Teamwork Graph connector ([manifest.yml](manifest.yml)). The matching engine is plain JavaScript in [src/engine](src/engine), shared with the UI and the sandbox. `npm test` runs every check with no site; [what the tests check](docs/TESTS.md). |
| Design | Atlassian Design System tokens, light and dark, with no automated accessibility issues (axe) on the 16 main screens in either theme. The desk opens on one number and one button. |
| Potential impact | Barnet spends about **4,550 officer hours a year (about £114,000)** answering questions it has already answered. If reuse saves half that time, that's about £57,000 a year back for one council; [the estimate](docs/proof/SAVINGS.md) shows its sources and its one assumption. Every UK council answers FOI requests under a 20-working-day legal deadline, and the numbers below come from real councils' logs, each method written down before it was run. |
| Innovation | Each request is replayed on the day it arrived, with only the answers given before it, so the app can't learn from the future. "Likely soon" foresees subjects that come back each year. The Repeat City shows a council's whole log at once. [Proof of release](docs/PROOF-OF-RELEASE.md) lets anyone check a published answer is word for word what was sent, with removed details marked, even [without our code](scripts/verify-receipt.mjs). |
| Presentation | The sandbox tour, the [demo script](docs/DEMO_SCRIPT.md) and this page. |

## Every number, and where it comes from

| Claim | Number | Proof |
| --- | --- | --- |
| Barnet requests answered before (pre-registered) | **36%** (29% to 42%) | [RESULTS.md](docs/proof/RESULTS.md) |
| Camden requests answered before (pre-registered) | **20%** (16% to 26%) | [RESULTS-CAMDEN.md](docs/proof/RESULTS-CAMDEN.md) |
| Strong matches right, on a fresh sample nobody tuned on | **28 of 45** Barnet, **28 of 49** Camden | [PRECISION.md](docs/proof/PRECISION.md) |
| The same kind of pairs, judged blind by a person | **88%** (83 of 94), against **59%** from the AI model | [BLIND.md](docs/proof/BLIND.md) |
| The same pairs, a second person | **87%** (75 of 86) | [BLIND.md](docs/proof/BLIND.md) |
| Claude in the app agrees with the AI model, where it can tell from titles | **86%** (132 of 154); unclear on **48%** | [CLAUDE-CHECK.md](docs/proof/CLAUDE-CHECK.md) |
| Barnet requests the app suggests an earlier answer for (the city) | **5,047 of 9,049** | [PRECISION.md](docs/proof/PRECISION.md) |
| Barnet requests a neighbouring council had answered | **22.9%** (15.7% to 30.7%) | [NEIGHBOURS.md](docs/proof/NEIGHBOURS.md) |
| Refusals that contradicted an earlier release | **0 of 40** | [CONSISTENCY-CAMDEN.md](docs/proof/CONSISTENCY-CAMDEN.md) |
| "Likely soon" picks that came back on time, against other subjects | **43%** against **17%** (Barnet) | [SEASONS.md](docs/proof/SEASONS.md) |
| Barnet requests answered on time, as requests grew every year | **96.9%** in 2021, **91.6%** in 2025 | [ONTIME.md](docs/proof/ONTIME.md) |
| Officer time Barnet spends re-answering repeats (estimate: published hours and pay rate) | **4,550 hours**, about **£114,000** a year | [SAVINGS.md](docs/proof/SAVINGS.md) |
| Days to answer a repeat against a new request (median, working days, post hoc) | **16** against **15** | [ONTIME.md](docs/proof/ONTIME.md) |

Every sample and judgement is in [docs/proof](docs/proof), with the script that made it, and [SUMMARY.md](docs/proof/SUMMARY.md) has every number in one table. The app suggests and an
officer decides: 56% suggested at Barnet against 36% in a judged sample is that gap, said openly in the app. The
samples were judged by an AI model, and each proof page says so. Two people then judged 100 of the pairs blind, and Claude
checked all 300 in the app. Each called more pairs useful, never fewer, so we quote the AI model's stricter figures.
[test/judges.test.js](test/judges.test.js) fails if any number here stops matching its proof file.

## Seen live

| Part | Where it has run |
| --- | --- |
| Install link, demo, **Check this site** 10 of 10 | Production install on a clean site, 19 Dec 2026 |
| Rovo agent and Teamwork Graph in Rovo search | Production install on a Forge demo site, 19 Dec 2026 |
| MCP server | Claude Code against the production install, 21 Dec 2026: the [12 tools](docs/img/live-mcp-tools.png) and the [desk answer](docs/img/live-mcp-desk.png), and a staff name [taken out](docs/img/live-mcp-after-fix.png) ([more](docs/demo/MCP.md#seen-on-production)) |
| Proof of release | Production install, 21 Dec 2026: the [reply](docs/img/live-proof-reply.png) and the [disclosure log page](docs/img/live-proof-page.png) carry the same fingerprint, and the [check page](docs/img/live-proof-check.png) says Matches |
| Repeat map and city, guided tour, "Likely soon", round-robins | Built and tested; runs in the sandbox |

## Limits, said plainly

- Matching reads titles and the request text. It suggests; it never sends anything on its own.
- The AI parts run on Claude through Forge LLMs, on Atlassian. Nothing is sent outside Atlassian.
- Wrenmouth City Council and everyone in it are fictional. Barnet's and Camden's figures come from their published
  logs under the Open Government Licence v3.0.

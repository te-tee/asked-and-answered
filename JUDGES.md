# For judges

**Asked & Answered** finds the freedom of information request a council has already answered, the day a new one
arrives, and drafts the reply from the earlier answer. An officer checks and sends it. On two London councils' real
logs, about a third (Barnet) and a fifth (Camden) of requests had been answered before.

## Three minutes, nothing to install

The [browser sandbox](https://te-tee.github.io/asked-and-answered/) runs the app's real code against an in-memory
Jira. A guided tour starts by itself and asks you to press the real buttons.

| Time | Chapter | What to look for |
| --- | --- | --- |
| 0:00 | The desk | 17 of 22 open requests can reuse an earlier answer. **Draft all 6**, then **Publish next**. |
| 0:45 | A request | The AI check ticks off each thing asked; the privacy check stops a staff name before sending. |
| 1:30 | The year | The repeat map, then **City** and **Barnet's real log**: 9,049 real requests as a city. Click a tower. |
| 2:15 | Deadlines, the public, Rovo | Rated with the regulator's bands; published answers shown as the public types; the agent. |
| 2:45 | Your own log | Drop in any council's CSV export: the file never leaves the page. |

## On your own site (10 minutes)

**You need** Jira Service Management, Confluence and **Rovo** (look for **Ask Rovo** at the top right of Jira), as an
organization admin. A [Forge demo site](https://developer.atlassian.com/platform/forge/provision-a-demo-development-site/)
has all three. On a free developer site Rovo is off: everything works except the agent and Rovo search.

1. **Install.** Open the [installation link](https://developer.atlassian.com/console/install/a6042d97-4407-4bbe-9670-d4ad8e6abf1e?signature=AYABeBq8jL1eh33wXbo1mfjZCWkAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB0UyTkIzON32efzm5wIzabAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDB44W%2B3PFwvh8hoSdwIBEIA7GApsNhSKTv6r%2FUBoQ42hEORmH61xfMKUmxCbIwbbYFf3ulqSPbU3JgE%2F2Fv%2FnxHM7OmhsO9LwL8n%2BAIAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEv8x6fojW4VF%2B3srx8D3P0AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM54q0mFaGYujjrUD4AgEQgDtYdu5sglNxOtTHJfr%2F7X%2BoyjEgWtQPEcHbJeUZmuewMLgKC0EyF0RU6uxrQZ2DXzgg0YPT6QOR9kQHRQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAZp8Aqr4MNqiV0DI5%2FP0BKkAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwKBOjlW9a3yfMjdXACARCAO0R9KWcpTiwUAm2zyMgBMFBz8u30v85s%2F1ShH3ig%2BNMPPb%2FhfaEku3oFGgLu3opI6QosnXo%2FA7Jpubn3AgAAAAAMAAAQAAAAAAAAAAAAAAAAACA20%2BQIW%2Fq%2BM7IFvhRNben%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI4zDcC58KXuf1l0GnGZ6UC53VmitBLwgVaJBt5qFPfoImUgtWadWo51k%2BbJipMW%2BTZLFYCFpfIzRd3XYZ58swFHq8%3D&product=confluence&product=jira), press **Get app** and choose your site. It installs on Jira and
   Confluence.
2. **Load the demo.** Jira **Settings > Apps > Asked & Answered > Load the demo** (3 minutes): a fictional council
   with 82 requests and a disclosure log. If a step stops on a brief Atlassian error, press **Continue loading**.
3. **Check it.** **Run the check**, below the demo: expect **10 of 10 passed** in about a minute.
4. **Try it.** Start with the three requests the loader names. On the pothole one, 1 of 3 questions was answered
   before: press **Send to Highways** on a new one. Or follow the [nine-step walkthrough](README.md#test-it-as-a-judge).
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
| Technical implementation | One Forge app on Jira Service Management and Confluence: request panel, records desk, portal panels, an arrival trigger, a Rovo agent with 12 actions, an MCP server and a Teamwork Graph connector ([manifest.yml](manifest.yml)). The matching engine is plain JavaScript in [src/engine](src/engine), shared with the UI and the sandbox. `npm test` runs every check with no site. |
| Design | Atlassian Design System tokens, light and dark, with no automated accessibility issues (axe) on 14 screens in either theme. The desk opens on one number and one button. |
| Potential impact | Every UK council answers FOI requests under a 20-working-day legal deadline. The numbers below come from real councils' logs, each method written down before it was run. |
| Innovation | Each request is replayed on the day it arrived, with only the answers given before it, so the app can't learn from the future. "Likely soon" foresees subjects that come back each year. The Repeat City shows a council's whole log at once. |
| Presentation | The sandbox tour, the [demo script](docs/DEMO_SCRIPT.md) and this page. |

## Every number, and where it comes from

| Claim | Number | Proof |
| --- | --- | --- |
| Barnet requests answered before (pre-registered) | **36%** (29% to 42%) | [RESULTS.md](docs/proof/RESULTS.md) |
| Camden requests answered before (pre-registered) | **20%** (16% to 26%) | [RESULTS-CAMDEN.md](docs/proof/RESULTS-CAMDEN.md) |
| Strong matches right, on a fresh sample nobody tuned on | **30 of 50** Barnet, **29 of 50** Camden | [PRECISION.md](docs/proof/PRECISION.md) |
| Barnet requests the app suggests an earlier answer for (the city) | **5,277 of 9,049** | [PRECISION.md](docs/proof/PRECISION.md) |
| Barnet requests a neighbouring council had answered | **22.9%** (15.7% to 30.7%) | [NEIGHBOURS.md](docs/proof/NEIGHBOURS.md) |
| Refusals that contradicted an earlier release | **0 of 40** | [CONSISTENCY-CAMDEN.md](docs/proof/CONSISTENCY-CAMDEN.md) |
| Barnet answered on time, as its requests more than doubled (its own due dates, post hoc) | **96.7%** in 2022, **91.4%** in 2025 | [TIME.md](docs/proof/TIME.md) |
| Days to answer a repeat against a new request (median, working days) | **16** against **16** | [TIME.md](docs/proof/TIME.md) |
| "Likely soon" picks that came back on time, against other subjects (asked less often, so a generous comparison) | **43%** against **17%** (Barnet) | [SEASONS.md](docs/proof/SEASONS.md) |

Every sample and judgement is in [docs/proof](docs/proof), with the script that made it. The app suggests and an
officer decides: 58% suggested at Barnet against 36% judged on a sample is that gap, said openly in the app.
[test/judges.test.js](test/judges.test.js) fails if any number here stops matching its proof file.

## Seen live

| Part | Where it has run |
| --- | --- |
| Install link, demo, **Check this site** 10 of 10 | Production install on a clean site, 19 Dec 2026 |
| Rovo agent and Teamwork Graph in Rovo search | Production install on a Forge demo site, 19 Dec 2026 |
| MCP server | Claude Code against the development install |
| Repeat map and city, guided tour, "Likely soon", round-robins | Built and tested; runs in the sandbox |

## Limits, said plainly

- Matching reads titles and the request text. It suggests; it never sends anything on its own.
- The AI parts run on Claude through Forge LLMs, on Atlassian. Nothing is sent outside Atlassian, unless you connect
  an MCP client yourself: then earlier answers and drafts go to that client, with pattern-found personal details removed.
- Wrenmouth City Council and everyone in it are fictional. Barnet's and Camden's figures come from their published
  logs under the Open Government Licence v3.0.

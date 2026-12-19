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

On a real site, follow the [setup steps](#set-it-up-on-your-own-site-step-by-step-about-10-minutes) below.

## Set it up on your own site, step by step (about 10 minutes)

**You need:** an Atlassian site with **Jira Service Management**, **Confluence** and **Rovo**, where you are an
**organization admin**. A [Forge demo site](https://developer.atlassian.com/platform/forge/provision-a-demo-development-site/)
(`forge site provision`) has all of these. To check a site has Rovo, look for **Ask Rovo** at the top right of Jira.
On a free developer site Rovo is off and can't be switched on: everything else works, but not the agent or Rovo
search.

**1. Install (2 minutes).** Open the [installation link](https://developer.atlassian.com/console/install/a6042d97-4407-4bbe-9670-d4ad8e6abf1e?signature=AYABeBq8jL1eh33wXbo1mfjZCWkAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB0UyTkIzON32efzm5wIzabAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDB44W%2B3PFwvh8hoSdwIBEIA7GApsNhSKTv6r%2FUBoQ42hEORmH61xfMKUmxCbIwbbYFf3ulqSPbU3JgE%2F2Fv%2FnxHM7OmhsO9LwL8n%2BAIAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEv8x6fojW4VF%2B3srx8D3P0AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM54q0mFaGYujjrUD4AgEQgDtYdu5sglNxOtTHJfr%2F7X%2BoyjEgWtQPEcHbJeUZmuewMLgKC0EyF0RU6uxrQZ2DXzgg0YPT6QOR9kQHRQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAZp8Aqr4MNqiV0DI5%2FP0BKkAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwKBOjlW9a3yfMjdXACARCAO0R9KWcpTiwUAm2zyMgBMFBz8u30v85s%2F1ShH3ig%2BNMPPb%2FhfaEku3oFGgLu3opI6QosnXo%2FA7Jpubn3AgAAAAAMAAAQAAAAAAAAAAAAAAAAACA20%2BQIW%2Fq%2BM7IFvhRNben%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI4zDcC58KXuf1l0GnGZ6UC53VmitBLwgVaJBt5qFPfoImUgtWadWo51k%2BbJipMW%2BTZLFYCFpfIzRd3XYZ58swFHq8%3D&product=confluence&product=jira), press **Get app**, choose your site and
approve. It installs on both Jira and Confluence, because answers are published to Confluence.

**2. Load the demo (3 minutes).** In Jira, open **Settings (gear) > Apps**. Under **Apps** in the sidebar, choose
**Asked & Answered**, scroll to **Demo: Wrenmouth City Council** and press **Load the demo**. It builds a fictional
council: a service project (key FOI), 82 requests and a disclosure log space, ticking each step. If a step stops on a
brief Atlassian error, press **Continue loading**: it carries on where it stopped and never files anything twice.

**3. Check it works (1 minute).** Below the demo, press **Run the check**. It files one new request and ticks ten
parts of the app on your site. Expect **10 of 10 passed**; a cross says what to fix.

**4. Try it.** The loader names three requests to start with. The nine-step walkthrough is in the
[README](README.md#test-it-as-a-judge).

**5. The bonus parts (optional, 3 minutes).** All three start in the same place:
[Atlassian Administration](https://admin.atlassian.com) > **Apps > Sites** > your site > **Connected apps**.
**Asked and Answered** appears **twice** there: one row is the Jira install and the other is the Confluence install.
That's normal.

- **Rovo agent:** nothing to switch on. In Jira or Confluence, open **Rovo** chat, choose **Records Officer** under
  agents and ask "What's due this week, and what's been asked before?" It's listed twice, once per install; either
  one works.
- **MCP server (Claude Code or any MCP client):** on **both** Asked and Answered rows, press **View app details** and
  under **Tools** press **Enable tools**. Until both are on, a client connects but lists no tools. Then run
  `claude mcp add --transport http asked-answered https://mcp.atlassian.com/forge/a6042d97-4407-4bbe-9670-d4ad8e6abf1e`,
  type `/mcp` in Claude Code, sign in (OAuth, no API key) and ask "What's due this week in FOI?"
- **Teamwork Graph:** on either Asked and Answered row, press **View app details**, open **Connections**, press
  **Connect** on **Published FOI answers** and approve. One connect covers both rows. Back in the app's Settings,
  **Other councils' answers** shows how many answers were sent and whether Rovo's search index has them yet. Indexing
  is done by Atlassian and can take a while; once it says ready, search Rovo for "pothole compensation".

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

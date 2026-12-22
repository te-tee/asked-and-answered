# Devpost submission text

Copy each section into the matching Devpost field. "About the project" is everything from **Inspiration** to
**What's next for Asked & Answered**, in place of Devpost's template. Its graphs load by themselves.

- **Project name:** Asked & Answered
- **Tagline:** Councils answer the same FOI questions again and again. Asked & Answered finds the earlier answer the moment a request lands and drafts the reply.
- **Thumbnail:** `docs/img/devpost/1-thumbnail.png`, only in the thumbnail field, not in the gallery.
- **Gallery:** these eight from `docs/img/devpost`, in this order, with these captions. The wide `graph-…` pictures are
  already in the story, and Devpost would crop them here.
  1. `3-records-desk.png`: 17 of 22 open requests can reuse an earlier answer. Each one is matched the moment it arrives.
  2. `9-real-city.png`: Barnet's 9,049 real requests as a city. Each tower is a subject people keep asking about.
  3. `4-part-by-part.png`: Claude ticks the parts that were answered before. Only the 3 new parts are left to do.
  4. `6-file-check.png`: A spreadsheet with a hidden sheet of phone numbers and emails is stopped before it is sent.
  5. `8-public-search.png`: The next person types everyday words and finds the published answer before they ask.
  6. `10-rovo-agent.png`: Rovo agent: the Records Officer says what is due and what was asked before.
  7. `11-teamwork-graph.png`: Teamwork Graph: other councils' published answers in Rovo search.
  8. `12-mcp.png`: MCP: the same 12 tools, asked from Claude Code.
- **Category:** Apps for Specialized Industries
- **Bonus prize:** Best apps with Teamwork Graph integration. The form takes one, and a submission can win one. The
  Rovo agent and the MCP server are named in the technology answer below.
- **Video:** https://youtu.be/lR1rg25mGbc
- **Installation link:** https://developer.atlassian.com/console/install/a6042d97-4407-4bbe-9670-d4ad8e6abf1e?signature=AYABeBq8jL1eh33wXbo1mfjZCWkAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB0UyTkIzON32efzm5wIzabAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDB44W%2B3PFwvh8hoSdwIBEIA7GApsNhSKTv6r%2FUBoQ42hEORmH61xfMKUmxCbIwbbYFf3ulqSPbU3JgE%2F2Fv%2FnxHM7OmhsO9LwL8n%2BAIAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEv8x6fojW4VF%2B3srx8D3P0AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM54q0mFaGYujjrUD4AgEQgDtYdu5sglNxOtTHJfr%2F7X%2BoyjEgWtQPEcHbJeUZmuewMLgKC0EyF0RU6uxrQZ2DXzgg0YPT6QOR9kQHRQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAZp8Aqr4MNqiV0DI5%2FP0BKkAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwKBOjlW9a3yfMjdXACARCAO0R9KWcpTiwUAm2zyMgBMFBz8u30v85s%2F1ShH3ig%2BNMPPb%2FhfaEku3oFGgLu3opI6QosnXo%2FA7Jpubn3AgAAAAAMAAAQAAAAAAAAAAAAAAAAACA20%2BQIW%2Fq%2BM7IFvhRNben%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI4zDcC58KXuf1l0GnGZ6UC53VmitBLwgVaJBt5qFPfoImUgtWadWo51k%2BbJipMW%2BTZLFYCFpfIzRd3XYZ58swFHq8%3D&product=confluence&product=jira
- **Code:** https://github.com/te-tee/asked-and-answered
- **Try it without a site:** https://te-tee.github.io/asked-and-answered/

## Inspiration

In the UK, anyone can ask their council for information, and the council has 20 working days to answer. Councils get an estimated [half a million requests a year](https://www.mysociety.org/2019/04/30/understanding-foi-in-local-government/). Many ask **the same thing**: potholes, parking fines, cyber attacks.

The answer already exists. Nobody remembers it, so an officer starts again from zero.

We read the real public log of Barnet, a London council. **About 1 in 3 requests had been answered before.**

![Two charts for Barnet, 2022 to 2025. Requests answered rose from 1,615 to 2,395. Answered on time fell from 95.9% to 91.6%.](https://raw.githubusercontent.com/te-tee/asked-and-answered/main/docs/img/devpost/graph-problem.png)

## What it does

**Asked & Answered finds the old answer the moment a request arrives in Jira, and drafts the reply from it.**

![Five steps in a loop: spot, draft, ask the teams, check and send, publish. The next request is answered before it's sent.](https://raw.githubusercontent.com/te-tee/asked-and-answered/main/docs/img/devpost/graph-steps.png)

1. **Spot.** The app finds the earlier answer. Claude ticks the parts it covers: "3 of 6 parts answered before".
2. **Draft.** One press writes the reply. New parts get a gap, and it can't be sent until the gaps are filled.
3. **Ask the teams.** Only the new parts go to the teams, as Jira sub-tasks.
4. **Check and send.** The app stops a file with a hidden sheet, the mistake that [exposed 9,483 police officers and staff](https://ico.org.uk/about-the-ico/media-centre/news-and-blogs/2024/10/what-price-privacy-poor-psni-procedures-culminate-in-750k-fine) in Northern Ireland. The officer sends, never the app.
5. **Publish.** The answer goes on a public page. The next person finds it **before they send a request**.

## How we built it

![Architecture. Jira, the help portal, the Rovo agent and the MCP server all use one Forge app. It works with Claude through Forge LLMs, Jira, Confluence and Teamwork Graph, all inside Atlassian.](https://raw.githubusercontent.com/te-tee/asked-and-answered/main/docs/img/devpost/graph-architecture.png)

- **Forge and React.** One backend serves Jira Service Management, the help portal, Rovo and MCP.
- **Rules match, Claude helps.** Clear rules find the earlier answer and show why. Claude, through Forge LLMs, checks which parts it covers.
- **Rovo agent:** ask the Records Officer "What's due this week, and what's been asked before?" It has 3 skills and 12 actions.
- **MCP:** the same 12 tools work in Claude Code.
- **Teamwork Graph:** other councils' published answers show up in Rovo search.
- **Runs on Atlassian.** The app makes no outside calls. The MCP tools stay off until an admin turns them on.

## Challenges we ran into

- **"Same question" is hard.** "Cyber attacks 2021 to 2025" is not "cyber attacks 2020 to 2024". So the app compares the years separately and marks what's missing.
- **Our first repeat counter was too generous.** It put 6,610 of 10,744 requests under one subject. We reported it as failed, fixed it, and kept the case as a test.

## Accomplishments that we're proud of

**We tested it on the real logs of two councils,** and wrote the method down before we ran it.

![Share of requests that had been answered before. Barnet 36%, likely 29% to 42%. Camden 20%, likely 16% to 26%. Matching identical titles alone finds 10% in Barnet.](https://raw.githubusercontent.com/te-tee/asked-and-answered/main/docs/img/devpost/graph-measured.png)

- **Time back:** repeats cost Barnet about 4,550 officer hours a year. If reuse saves half, that's about **£57,000 back, every year**. This is an estimate: no council uses the app yet.
- **One press answers twelve people** who asked the same thing.
- **Proof:** each published answer has a fingerprint. Change one number, and it doesn't match.

Every number has its data and its script in [docs/proof](https://github.com/te-tee/asked-and-answered/tree/main/docs/proof), the weaker ones too.

## What we learned

- **Real data finds what demo data hides.** Barnet's log broke our first way of counting. Our demo data never did.
- **AI should help, not decide.** A match can be wrong. So the app suggests, and the officer decides.

## What's next for Asked & Answered

- Try it with a real records team, and measure the time it saves.
- Test it on more councils' logs, and add more laws, such as Ireland's and Australia's.

## Built with (its own field)

Forge, Forge LLMs, Claude, Jira Service Management, Jira, Confluence, Rovo, MCP, React, Vite, Node.js

# Form answers

- **Start date:** 15.12.2026. **New or existing:** New.
- **App ID:** ari:cloud:ecosystem::app/a6042d97-4407-4bbe-9670-d4ad8e6abf1e

## Testing instructions

No login is needed. Everything runs on your own site.

YOU NEED
A site with Jira Service Management, Confluence and Rovo, and an organization admin account. A Forge demo site has all of these.

SET UP
1. Open the installation link and install the app on both Jira and Confluence.
2. Go to Jira settings > Apps > Asked & Answered and press "Load the demo" (about 3 minutes). It makes a fictional council with 82 requests. If it stops on a short Atlassian error, press "Continue loading".
3. Press "Run the check" below it. Expect 10 of 10 passed in about a minute.

TRY IT
4. Open the project Wrenmouth Information Requests > Records desk. The green box shows how many open requests can reuse an earlier answer.
5. Open "Cyber attacks on the council 2021-2025". The panel shows which parts were answered before. Press "Draft answer from FOI-...". New parts are gaps, and it can't be sent until they're filled.
6. Open "All consultant contracts signed in 2025". Press "Draft answer from FOI-...", then "Use the demo's file". A hidden sheet stops it. Press "Send only the visible cells, as CSV", then "Send to requester".
7. Go to Records desk > Repeat map and press "Replay it" to see the council's whole log as a city.
8. Open the project's help portal > Information request and type "parking fines 2025". The published answer shows up before you send anything.

BONUS PARTS
9. Rovo agent: open Ask Rovo, choose "Records Officer" and ask "What's due this week, and what's been asked before?"
10. Teamwork Graph: go to admin.atlassian.com > Apps > Sites > your site > Connected apps > Asked and Answered > View app details > Connections, and press "Connect" on "Published FOI answers". When the app's settings say "Search index: ready" (about 5 minutes), search Rovo for "pothole compensation".
11. MCP: Asked and Answered is listed twice there, for Jira and Confluence. On both, open View app details > Tools and press "Enable tools". Then run this, type /mcp to sign in, and ask "What's due this week in FOI?"
claude mcp add --transport http asked-answered https://mcp.atlassian.com/forge/a6042d97-4407-4bbe-9670-d4ad8e6abf1e

NO SITE?
https://te-tee.github.io/asked-and-answered/ runs the same app in your browser, with a guided tour. The AI answers there are simulated.

## How it meets the main technology requirement

Asked & Answered is built fully on Atlassian Forge, with Custom UI in React. The app runs on Atlassian and makes no calls outside it. With MCP, it's the other way round: an AI tool like Claude Code calls the app, and only after an admin turns the tools on.

- Jira Service Management: the records desk, a panel on every request, the search in the help portal, and a trigger that matches each new request.
- Jira: new parts go to teams as sub-tasks, and a workflow validator can stop a request from closing while a part is still open.
- Confluence: the public log, with one page for each published answer.
- Teamwork Graph: a graph:connector sends other councils' published answers into the graph, so Rovo Search and Rovo Chat can find them.
- Rovo: an agent called Records Officer, with 3 skills and 12 actions. It saves nothing until the officer says yes.
- Atlassian MCP: a rovo:mcp server with the same 12 tools. We use them from Claude Code.
- Forge LLMs: Claude checks which parts were answered before, looks for personal names, and rewrites letters in plain English.

## Why this track

Asked & Answered is made for one kind of team: the people who answer freedom of information requests in local government.

Their work has its own laws, deadlines, reasons to refuse, and public log. A normal help desk doesn't know any of that. The app has five of these laws built in, for the UK, Scotland, the US and Germany.

We tested it on the real public logs of two London councils. In Barnet, about 1 in 3 requests had been answered before.

## Experience building with Forge

WHAT WORKED WELL
- One manifest reached Jira Service Management, the help portal, Confluence, Rovo, MCP and Teamwork Graph.
- The Rovo agent and the MCP server share the same 12 actions, so we wrote each tool once.
- Forge LLMs gave us Claude with no API key, and the request text stays on Atlassian.

WHAT WE STRUGGLED WITH
- App properties come back as text, not as objects. Our demo loader ran in a loop until we found out.
- With ES modules, the import of @forge/resolver was wrapped. Our tests passed, but every call failed on a real site.
- New and old sites use different template keys for service projects, so our setup failed on new sites.
- Our Teamwork Graph answers never showed up in search until we changed who could see them from EVERYONE to ATLASSIAN_WORKSPACE.

WHAT WE WOULD IMPROVE
- A clear message when a connector's data isn't indexed, and why.
- One switch for MCP tools. Today an admin turns them on twice, once for Jira and once for Confluence.
- An official fake Jira for tests. We had to write our own.

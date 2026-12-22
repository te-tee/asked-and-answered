# Asked & Answered

### Councils answer the same Freedom of Information questions again and again. Asked & Answered stops that.

In the London Borough of Barnet, requests rose by almost half from 2022 to 2025 and on-time answers fell from 95.9% to 91.6%.
About **1 request in 3** asked for something the council had already sent someone else. That's about **4,550 officer
hours, about £114,000 a year, spent answering questions twice** ([an estimate](docs/proof/SAVINGS.md)).

Asked & Answered finds the earlier answer the moment a request lands, drafts the reply from it, sends only what's new
to the teams, and publishes the answer so the next person finds it before they ask. Reusing earlier answers could give
Barnet back **about £57,000 a year**: one council, from its own published log
([how we worked it out](docs/proof/SAVINGS.md)).

<p align="center">
  <a href="https://youtu.be/lR1rg25mGbc"><b>▶&nbsp;Watch the video</b></a> (4:22)
  &nbsp;·&nbsp;
  <a href="https://te-tee.github.io/asked-and-answered/"><b>Try it in your browser</b></a> (nothing to install, guided tour)
  &nbsp;·&nbsp;
  <a href="https://developer.atlassian.com/console/install/a6042d97-4407-4bbe-9670-d4ad8e6abf1e?signature=AYABeBq8jL1eh33wXbo1mfjZCWkAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB0UyTkIzON32efzm5wIzabAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDB44W%2B3PFwvh8hoSdwIBEIA7GApsNhSKTv6r%2FUBoQ42hEORmH61xfMKUmxCbIwbbYFf3ulqSPbU3JgE%2F2Fv%2FnxHM7OmhsO9LwL8n%2BAIAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEv8x6fojW4VF%2B3srx8D3P0AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM54q0mFaGYujjrUD4AgEQgDtYdu5sglNxOtTHJfr%2F7X%2BoyjEgWtQPEcHbJeUZmuewMLgKC0EyF0RU6uxrQZ2DXzgg0YPT6QOR9kQHRQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAZp8Aqr4MNqiV0DI5%2FP0BKkAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwKBOjlW9a3yfMjdXACARCAO0R9KWcpTiwUAm2zyMgBMFBz8u30v85s%2F1ShH3ig%2BNMPPb%2FhfaEku3oFGgLu3opI6QosnXo%2FA7Jpubn3AgAAAAAMAAAQAAAAAAAAAAAAAAAAACA20%2BQIW%2Fq%2BM7IFvhRNben%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI4zDcC58KXuf1l0GnGZ6UC53VmitBLwgVaJBt5qFPfoImUgtWadWo51k%2BbJipMW%2BTZLFYCFpfIzRd3XYZ58swFHq8%3D&product=confluence&product=jira"><b>Install on your Jira site</b></a>
  &nbsp;·&nbsp;
  <a href="JUDGES.md"><b>Judging? One page</b></a>
</p>

![Barnet's real log growing as a city, one tower per subject; the demo council's tallest tower, where one answer covers 12 requests; two new parts sent to their teams; a spreadsheet with a hidden sheet stopped before it's sent; and the portal answering a question before it's asked](docs/img/story.gif)

<p align="center"><sub>A Forge app for Jira Service Management and Confluence. Runs on Atlassian: no data leaves it.</sub></p>

## How it works

```mermaid
flowchart LR
  A["<b>1 Spot</b><br/>matched the<br/>moment it lands"] --> B["<b>2 Draft</b><br/>from the<br/>earlier answer"] --> C["<b>3 Ask the teams</b><br/>only for<br/>what's new"] --> D["<b>4 Send and publish</b><br/>privacy-checked<br/>and fingerprinted"] --> E["<b>5 Head off the next</b><br/>answered on the<br/>portal as people type"]
```

| Step | What happens |
| --- | --- |
| **1 Spot** | A request arrives. It's matched against every earlier answer, question by question, and gets its legal due date. |
| **2 Draft** | **Draft answer** writes the reply from the earlier answer, with a gap for each new part. |
| **3 Ask the teams** | **Ask the teams** sends each new part to the team that holds it, due before the legal date. |
| **4 Send and publish** | Other people's details are taken out, and attached files are checked for hidden data. **Publish** puts the answer on the disclosure log, with proof it's what was sent. |
| **5 Head off the next** | On the portal, people see the published answer as they type, before they send a request. |

## See it

<table>
<tr>
<td colspan="2" valign="top"><b>Barnet's real log as a city</b><br/><img src="docs/img/readme/city.png" alt="Barnet's 9,049 real requests as a 3D city, each tower a subject asked again"/><br/>9,049 real requests, grouped into districts by topic. Each tower is a subject people asked again, one floor per request.</td>
</tr>
<tr>
<td width="50%" valign="top"><b>The records desk</b><br/><img src="docs/img/readme/desk.png" alt="Records desk: 17 of 22 open requests can be answered from an earlier answer, with Draft all 6"/><br/>17 of 22 open requests can reuse an earlier answer. One press drafts them.</td>
<td width="50%" valign="top"><b>What's answered, what's new</b><br/><img src="docs/img/readme/ai-check.png" alt="AI check: 2 of 4 parts answered before, the 2 new parts sent to teams as sub-tasks"/><br/>Claude ticks what the earlier answer covers. New parts go to their teams.</td>
</tr>
<tr>
<td valign="top"><b>The draft, with gaps for what's new</b><br/><img src="docs/img/readme/draft.png" alt="Draft reply built from the earlier answer, with the two new parts marked in square brackets"/><br/>Built from the earlier answer. It can't be sent until the gaps are filled.</td>
<td valign="top"><b>Nothing hidden goes out</b><br/><img src="docs/img/readme/file-check.png" alt="File check stopping a spreadsheet: a hidden sheet with 36 staff contacts and a hidden column, with a button to send only the visible cells"/><br/>Every attached file is opened first. A hidden sheet stops it, and one press sends only what you can see.</td>
</tr>
<tr>
<td valign="top"><b>Answered before they ask</b><br/><img src="docs/img/readme/portal.png" alt="Customer portal showing published answers as someone types parking fines 2025 by street"/><br/>The portal shows published answers as people type, and says which year isn't covered.</td>
<td valign="top"><b>Proof of release</b><br/><img src="docs/img/readme/proof.png" alt="Check page saying Matches: the published page is word for word what was sent, with three personal details marked removed"/><br/>Anyone can check a published answer is word for word what was sent.</td>
</tr>
<tr>
<td valign="top"><b>Records Officer in Rovo</b><br/><img src="docs/img/readme/rovo.png" alt="Rovo agent answering are we on track with our deadlines and what's due this week"/><br/>Ask about deadlines and repeats. It drafts; sending stays with the officer.</td>
<td valign="top"><b>The same tools over MCP</b><br/><img src="docs/img/live-mcp-tools.png" alt="Claude Code listing the app's 12 MCP tools on the production install"/><br/>Claude Code on the production install: the agent's 12 tools, over MCP.</td>
</tr>
</table>

## Measured on two real councils

- **36%** of Barnet's requests had been answered before (29% to 42%); **20%** at Camden. The test was
  [written down before it was run](docs/proof/PREREGISTRATION.md).
- When the app is confident, its match is right about **6 in 10** times; two people judging blind called **88%** and
  **87%** of the pairs useful. We quote the strictest figure.
- Every number, with its proof: [SUMMARY.md](docs/proof/SUMMARY.md).

## Also in the box

- **Legal deadlines** in working days for UK FOIA and EIR, Scotland, US FOIA and Germany, every rule cited.
- **On-time rate** rated with the regulator's (ICO) bands, and the requests that decide it this week.
- **Privacy check** before anything is sent or published.
- **File check**: every Excel, Word, PDF or CSV file is opened before it goes out. Hidden sheets, rows and columns,
  pivot table data, tracked changes, comments and words left under a black box stop it, and a workbook can go as a CSV
  of its visible cells instead. A hidden sheet in an FOI reply cost Northern Ireland's police [£750,000](https://ico.org.uk/about-the-ico/media-centre/news-and-blogs/2024/10/what-price-privacy-poor-psni-procedures-culminate-in-750k-fine).
- **Likely soon**: subjects that come back at the same time every year.
- **How other councils answered** the same question.
- **Round-robins**: twelve near-identical requests answered once.
- **Labels in Jira's own queue** the moment a request arrives.
- **Your own log**: drop in a CSV export and see your own repeat map.
- **Teamwork Graph**: other councils' published answers in Rovo search.

Runs entirely on Atlassian (Forge, and Claude through Forge LLMs): no data leaves the site. Built for Atlassian
Codegeist 2026, Apps for Specialized Industries.

## Architecture

```mermaid
flowchart LR
  subgraph site[Atlassian site]
    Panel[Issue panel]
    Desk[Records desk]
    Admin[Settings and demo loader]
    Portal[Portal form and request page]
    Rovo[Rovo: Records Officer agent and 2 skills]
    MCP[MCP clients]
    JiraData[(Jira issues, issue properties, app properties)]
    Conf[(Confluence disclosure log)]
  end
  subgraph forge[Forge functions]
    Resolver[resolver: src/index.js]
    Actions[12 actions: src/rovo.js]
    Engine[engine: clock, matcher, groups, draft, replay, map, compliance, privacy]
    LLM[Forge LLMs: Claude on Atlassian]
  end
  Panel --> Resolver
  Desk --> Resolver
  Admin --> Resolver
  Portal --> Resolver
  Rovo --> Actions
  MCP --> Actions
  Resolver --> Engine
  Actions --> Engine
  Resolver --> JiraData
  Actions --> JiraData
  Resolver --> Conf
  Resolver --> LLM
  Actions --> LLM
```

- **Forge Custom UI** (React 18, Vite) for the issue panel, the issue context panel, project page, admin page and two portal modules; one
  **resolver** function behind them.
- **Everything is stored in the site itself.** Team settings are a Forge app property. Each request's record (clock
  events, what was released, which earlier answer it came from and why, round-robin group, publication) is the
  `aa.request` issue property, indexed through `jira:entityProperty` so JQL can find it. Published answers are
  Confluence pages. There is no external storage and no call to anywhere outside Atlassian, so the app is built to
  qualify for Runs on Atlassian.
- **People only see what they can browse.** Officer screens and Rovo actions read as the user. The app writes only its
  own properties, and only after a read as the user proved access. The arrival trigger has no user, so it runs as the app,
  only on the records project, and writes only the due date, one label and one internal note. Portal code runs as the app and returns only
  published answers. When an MCP client can't act as the user yet, a single request is read as the app only after Jira's
  permission check says the caller can browse it; desk-wide reads never fall back. [docs/SECURITY.md](docs/SECURITY.md) lists
  where every piece of data lives, who each entry point runs as and why each permission is needed.
- **Matching is deterministic and explainable** (`src/engine/matcher.js`, `text.js`): requests become bags of concepts
  ("parking fines" = "PCNs" = "penalty charge notices", synonyms, light stemming, FOI boilerplate dropped), compared by
  TF-IDF cosine with the title weighted double and years compared separately. Every match shows the words it matched
  on, and the matcher needs no model.
- **A second look when nothing matches** (`src/engine/secondlook.js`, `src/secondLook.js`): "rubbish dumped illegally" is
  read as fly-tipping from a short table of everyday words, and the same matcher searches again. If that finds nothing,
  officers also get Claude's suggested search words, shown only when its match check agrees. The portal never calls a
  model. The matcher and the published proof numbers are unchanged: the replay doesn't use the second look.
- **AI as a second opinion, on Atlassian** (`src/ai.js`, `src/engine/ai.js`): Claude through Forge LLMs (the `llm`
  module) checks what an earlier answer covers, finds names the patterns can't, and rewrites letters in plain English.
  A rewrite is thrown away if any date, number or reference changes. Results are cached on the issue until the text
  changes. If the model isn't available, every screen works without it.

| Module | Manifest | Code |
|---|---|---|
| Issue panel | `jira:issuePanel` | `ui/src/views/Panel.jsx`, `src/service.js`, `src/answer.js` |
| Context panel and its lozenge ("Asked before", "Round-robin of 12", "Overdue") on every request, draft in a modal | `jira:issueContext` | `ui/src/views/Context.jsx`, `src/context.js` |
| Records desk and Draft all | `jira:projectPage` | `ui/src/views/Desk.jsx`, `src/desk.js`, `src/batch.js` |
| Repeat map | `jira:projectPage` | `ui/src/views/RepeatMap.jsx`, `src/map.js`, `src/engine/map.js` |
| Deadlines, rated with the ICO's bands | `jira:projectPage` | `ui/src/views/Compliance.jsx`, `src/compliance.js`, `src/engine/compliance.js` |
| AI check and plain-English rewrite | `llm` | `ui/src/components/AiCheck.jsx`, `src/ai.js`, `src/engine/ai.js` |
| Privacy check before sending and publishing | | `ui/src/components/Privacy.jsx`, `src/privacy.js`, `src/engine/privacy.js` |
| File check: hidden data in Excel, Word, PDF and CSV files, then sent with the letter | | `ui/src/components/FileBox.jsx`, `ui/src/files.js`, `src/engine/filecheck.js`, `src/engine/pdfcheck.js` |
| Repeat map of your own log (CSV read in the browser, nothing uploaded) | `jira:projectPage` | `ui/src/components/ImportMap.jsx`, `src/engine/csv.js`, `src/engine/replay.js` |
| Settings, demo loader and test requests | `jira:adminPage` | `ui/src/views/Admin.jsx`, `ui/src/components/DemoLoader.jsx`, `src/seed/` |
| Portal search before sending | `jiraServiceManagement:portalRequestCreatePropertyPanel` | `ui/src/views/PortalCreate.jsx`, `src/portal.js` |
| Portal "when to expect a reply" | `jiraServiceManagement:portalRequestDetail` | `ui/src/views/PortalDetail.jsx` |
| Records Officer agent | `rovo:agent` | `rovo/prompt.txt`, `src/rovo.js` |
| Skills | `rovo:skill` ×3 | `skills/answer-from-earlier`, `skills/weekly-records-review`, `skills/clear-the-ready-pile` |
| MCP server | `rovo:mcp` | the same twelve actions |
| Teamwork Graph connector: other councils' published answers, found by Rovo Search and Rovo Chat | `graph:connector`, `scheduledTrigger` | `src/graph.js`, `src/engine/graph.js`, `ui/src/components/Neighbours.jsx` |
| Actions | `action` ×12 | read: `find-asked-before`, `search-answers`, `desk-summary`, `request-clock`, `draft-response`, `deadline-forecast`, `ready-drafts`, `privacy-check`, `check-consistency`; internal changes after the user says yes: `save-draft-note`, `save-ready-drafts`, `record-clock-event` |

## Deploy

You need an Atlassian account and Node.js 22 or later. Rovo chat may not show on a free developer site, so use a
**Forge demo site**: it comes with enterprise editions of Jira, Jira Service Management, Confluence and Rovo, and stays
active for 90 days ([Atlassian's guide](https://developer.atlassian.com/platform/forge/provision-a-demo-development-site/)).

```bash
npm install -g @forge/cli@latest
forge login                         # your Atlassian email and an API token from id.atlassian.com

git clone https://github.com/te-tee/asked-and-answered.git
cd asked-and-answered
npm install
npm --prefix ui install
npm test                            # every test, no site needed: what they check is in docs/TESTS.md
npm run build                       # builds the Custom UI into ui/dist

forge register                      # once: gives the app your own id (rewrites app.id in manifest.yml)
forge deploy -e development
forge site provision                # once: your demo site, or the one you already have
forge install -d -p Jira -e development
forge install -d -p Confluence -e development   # the disclosure log is written to Confluence
forge eligibility -e development    # checks Runs on Atlassian
```

To install on a site of your own instead, replace `-d` with `-s your-site.atlassian.net`. That site needs Jira Service
Management, Confluence and, for the agent, Rovo. The AI check uses Forge LLMs; on a site without them, every screen
works the same without it. After changing the manifest, run `forge deploy -e development` again,
then `forge install -d -p Jira -e development --upgrade` and the same for Confluence. Adding the `llm` module counts
as a change of permissions, so the site admin approves the upgrade once (Jira settings > Apps > Manage apps).

Then, on the site:

1. **Jira settings > Apps > Asked & Answered > Load the demo.** It creates the Wrenmouth Information Requests project
   (key FOI), the "Information request" request type, 82 requests and the Wrenmouth FOI Disclosure Log space, with
   progress as it goes. When it's done it links three requests to start with.
2. Under it, press **Run the check** in **Check this site**. It files one new request, waits for Jira's own trigger
   to match it, and ticks ten parts of the app on your site in about a minute: matching, drafting, due dates,
   round-robins, the privacy check, the disclosure log, the portal and AI. A cross says what to fix.
3. Open the project and choose **Records desk** in its sidebar.
4. Open any request: the **Asked & Answered** panel is on the right.
5. Open the project's portal and choose **Information request** to see the search before sending.
6. Open Rovo chat, choose **Records Officer** under agents and ask "What's due this week, and what's been asked before?"
7. **From Claude Code or any MCP client** (tested with Claude Code against the demo site):
   1. In [Atlassian Administration](https://admin.atlassian.com), open **Apps > Sites > your site > Connected apps >
      Asked and Answered**. It's listed twice, once for Jira and once for Confluence: on **each**, open **View app
      details** and under **Tools** press **Enable tools**. Until both are on, the client connects but lists no tools.
   2. `claude mcp add --transport http asked-answered https://mcp.atlassian.com/forge/<app id>` (the UUID after
      `app/` in `manifest.yml`), then `/mcp` in Claude Code and sign in with OAuth (no API key).
   3. Ask "What's due this week in FOI?" The twelve tools run as you, with your Jira permissions. Personal details are
      removed from earlier answers and draft letters before they leave Atlassian: emails, phone numbers, addresses, ID
      and bank numbers by pattern, and people's names by the AI check when it's on. Officers still see the full text
      in Jira.

8. **Teamwork Graph, so Rovo can find other councils' answers.** In [Atlassian Administration](https://admin.atlassian.com),
   open **Apps > Sites > your site > Connected apps > Asked and Answered** (the Jira one), then **View app details >
   Connections**, and under Teamwork Graph connectors press **Connect** on **Published FOI answers**. The demo's two
   neighbouring councils are sent at once (a large log goes a little each hour), and **Settings > Other councils'
   answers** says how many were sent and whether Rovo's search index has them yet. Indexing is done by Atlassian
   and can take a while; once it says ready, search Rovo for "pothole compensation".

9. **Optional: stop a request being resolved with a part still open.** In the requests project's workflow, edit the
   **Resolve** transition and add the validator **Parts sent to teams are answered**. Resolve is then refused while a
   part sent to a team is open.

**Install the published app:** [installation link](https://developer.atlassian.com/console/install/a6042d97-4407-4bbe-9670-d4ad8e6abf1e?signature=AYABeBq8jL1eh33wXbo1mfjZCWkAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB0UyTkIzON32efzm5wIzabAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDB44W%2B3PFwvh8hoSdwIBEIA7GApsNhSKTv6r%2FUBoQ42hEORmH61xfMKUmxCbIwbbYFf3ulqSPbU3JgE%2F2Fv%2FnxHM7OmhsO9LwL8n%2BAIAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEv8x6fojW4VF%2B3srx8D3P0AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM54q0mFaGYujjrUD4AgEQgDtYdu5sglNxOtTHJfr%2F7X%2BoyjEgWtQPEcHbJeUZmuewMLgKC0EyF0RU6uxrQZ2DXzgg0YPT6QOR9kQHRQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAZp8Aqr4MNqiV0DI5%2FP0BKkAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwKBOjlW9a3yfMjdXACARCAO0R9KWcpTiwUAm2zyMgBMFBz8u30v85s%2F1ShH3ig%2BNMPPb%2FhfaEku3oFGgLu3opI6QosnXo%2FA7Jpubn3AgAAAAAMAAAQAAAAAAAAAAAAAAAAACA20%2BQIW%2Fq%2BM7IFvhRNben%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI4zDcC58KXuf1l0GnGZ6UC53VmitBLwgVaJBt5qFPfoImUgtWadWo51k%2BbJipMW%2BTZLFYCFpfIzRd3XYZ58swFHq8%3D&product=confluence&product=jira) (Jira and Confluence). To share your own deploy, open
the app in the [developer console](https://developer.atlassian.com/console/myapps/), go to **Distribution**, start
sharing and copy the installation link.

## Test it as a judge

**Setting up a site?** Follow the numbered steps in [JUDGES.md](JUDGES.md#on-your-own-site-10-minutes):
install, load the demo, check, then the optional Rovo, MCP and Teamwork Graph parts.

With the demo loaded, **Check this site** (in settings, under the demo) shows in about a minute that each part works
on your site, including the live arrival trigger:

![Check this site in the browser sandbox: ten checks passed](docs/img/sitecheck.png)

Then:

1. **Records desk**: 17 of 22 open requests can be answered from an earlier answer. Press **Draft all 6**, read
   the list (one draft has a staff member's name, phone and email), and save.
2. **Records desk, Repeat map**: it opens on the city, 31 of 82 requests already answered the day they arrived.
   Click the tallest tower's label, then **Answer FOI-71**: it opens the request in step 4. **Barnet's real log**
   shows the same for 9,049 real requests. **Timeline** shows each subject's chain, and below it **Use a sample log**
   maps a fictional council's three-year log the same way.
3. **"All consultant contracts signed in 2025"** (linked from the loader): the right-hand panel says *Asked before*;
   below the description, the AI check shows "All 5 parts answered before". Under **Earlier answers**, **Confirm** or **Not the same** records your word on the match, and the desk counts it. Press **Draft answer from FOI-…**, try **Rewrite in
   plain English**. Under **Files to send with the letter**, press **Use the demo’s file**: a hidden sheet of staff
   contacts stops it. Press **Send only the visible cells, as CSV**, then **Send to requester**: the privacy check crosses out the staff member's details. Press
   **Remove 3 and continue**, then **Send now**.
4. **"Cyber attacks on the council 2021-2025"**: one of twelve near-identical requests. The AI check says "2 of 4
   parts answered before · 2 new". Press **Ask the teams for the 2 new parts**: one sub-task goes to IT and digital,
   one to Finance, each due before the legal date. The draft leaves a gap for each and won't send until they're filled.
   Under it, Ashmere released this round-robin in part and Fenmoor refused it under s.31. Fill the gaps, tick **Then
   send the same answer to the other 11 requests in this round-robin**, and send: the request stays open until both
   sub-tasks are done.
5. **Desk, Deadlines**: 91.1% on time, Adequate. Two requests this week decide whether it drops to Unsatisfactory, and
   the round-robin of twelve lands after Christmas.
6. **Desk, Publish next**: pothole compensation, asked three times and never published. Press **Publish to disclosure log**,
   check the preview and publish: a page appears in the Confluence space, without anyone's name. Open it: the proof of
   release shows the page rebuilds the fingerprint in the release log.
7. **Portal, Information request**: type "parking fines 2025". The published answer shows before a request is sent;
   press **This answers my question**. Then try "parking fines 2027": the portal says 2027 isn't published yet. Ask
   two things at once ("Parking fines in 2025 by street. Also, how much was spent on consultants in 2025/26?") and it
   says which one is already answered and which to keep in the request.
8. **Rovo, Records Officer**: "Are we on track with our deadlines?", then "Draft everything that's ready from earlier
   answers", and on a request "When is this due, and why?"
9. **Settings, Send a test request**: a new request is filed as a member of the public would file it. Open the desk:
   it's there, marked *New today*, with its earlier answer ready. **Choose a CSV file** on the repeat map takes a CSV
   export of any FOI log.

### On your own requests

Settings > **Your records project** asks three things: the service project requests arrive in, the request type people
ask with, and the Confluence space answers are published to. **Save and check** shows what's ready. **Read past
replies** then reads the last public reply on each closed request, so the desk can match against years of answers sent
before the app was installed.

The [browser sandbox](https://te-tee.github.io/asked-and-answered/) runs the same tour without a site.

## Develop

```bash
npm test                            # engine and backend tests against an in-memory Jira and Confluence
npm --prefix ui run sandbox         # the sandbox in your browser
npm --prefix ui run build:sandbox   # static build in ui/sandbox-dist (what GitHub Pages serves)
```

- `src/engine/`: pure logic, no Atlassian calls (clock, holidays, laws, matcher, groups, draft, disclosure, replay,
  map, compliance, privacy, file check, AI prompts and checks).
- `src/`: Forge functions (resolver handlers, Rovo actions, portal, publish, demo loader).
- `test/fakeAtlassian.js`: the in-memory Jira, Service Management and Confluence that the tests and the sandbox use.
- `docs/proof/`: the pre-registered real-data tests on Barnet's and Camden's logs, the judged pairs and the scripts that run them.
- `scripts/a11y/`: axe-core WCAG 2.2 AA checks on 16 screens in both themes (0 violations), plus keyboard and
  reduced-motion checks.
- `docs/video/`: the [demo video](https://youtu.be/lR1rg25mGbc)'s intro and outro clips, its subtitles, and how to render the clips.
- `docs/DEMO_SCRIPT.md`, `docs/DEVPOST.md`, `docs/SUBMISSION_CHECKLIST.md`: the video script and the submission.

CI runs the tests and both builds on every pull request. Wrenmouth City Council and everyone in it are fictional.

## License

MIT

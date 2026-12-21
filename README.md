# Asked & Answered

In a London council's real log, about one FOI request in three had already been answered. Asked & Answered spots it
question by question the moment it lands in Jira Service Management, drafts the reply, leaves the officer only what's new, and sends only what's new to the
right team.

![Barnet's real log playing as a city; the demo council's tallest tower opening the request still to answer; its two new parts sent to teams; and the portal answering a question before it's sent](docs/img/story.gif)

Built for Atlassian Codegeist 2026, Apps for Specialized Industries. Runs entirely on Atlassian: no data leaves the site.

**Try it without a site:** the [browser sandbox](https://te-tee.github.io/asked-and-answered/) runs the real backend and
UI against an in-memory Jira, with a guided tour that lights up each part and asks you to press the real buttons.

**Judging?** [JUDGES.md](JUDGES.md) is one page: a 3-minute path, where each criterion shows, and every number
linked to its proof.

## Why

Public bodies answer more information requests every year, and many of them have been asked and answered before.
The US government received a record 1,707,197 FOIA requests in fiscal year 2025, up 13.7%
([DOJ Office of Information Policy](https://www.justice.gov/oip/blog/summary-fiscal-year-2025-annual-foia-reports-published)).
UK bodies monitored by the government received 94,526 FOI requests in 2025, up 14%
([GOV.UK](https://www.gov.uk/government/statistics/freedom-of-information-statistics-annual-2025/freedom-of-information-statistics-annual-2025-bulletin)).
A records team usually learns that a request is a repeat only when someone remembers it. Journalists send the same
request to every council at once (a round-robin), and subjects get asked again and again without anyone publishing
the answer.

**We measured it on a real council.** In the London Borough of Barnet's published log of 10,744 requests, an estimated
**36%** (95% interval 29% to 42%) asked for information the council had already sent to someone else, about 730
requests a year. In 2025 that was about 850 repeats: about 4,550 officer hours, about £114,000, at published time and pay
rates ([the estimate](docs/proof/SAVINGS.md)). Matching identical titles finds 10%. The test was [pre-registered](docs/proof/PREREGISTRATION.md)
before the data was run, and the [results](docs/proof/RESULTS.md) include the two things it showed were wrong, now fixed.
A second council, Camden, [replicated it](docs/proof/RESULTS-CAMDEN.md) at a lower rate: about **20%** (16% to 26%)
of 4,347 requests. Reading the judged pairs made the matcher stricter: on a fresh sample from each council, about
[6 in 10](docs/proof/PRECISION.md) of its strong matches were the same question. An AI model judged these samples, and
every judged pair is published. Two people then judged 100 of them [blind](docs/proof/BLIND.md) and called 88% and 87% useful
where the AI model called 59%, and [Claude in the app](docs/proof/CLAUDE-CHECK.md) agreed with the AI model on 86% of
the pairs it could judge. We quote the strictest figures.

## What it does

![Records desk](docs/img/desk.png)

**The records desk opens on the point.** "17 of 22 open requests can be answered from an earlier answer", with the
ready ones listed soonest deadline first, each beside the answer it can reuse. **Draft all 6** drafts them at once.
A request that arrives this minute shows up here marked *New today*, with its earlier answer ready.

![Barnet's real log as a city](docs/img/city.png)

**The Repeat City.** The repeat map opens on a city: every subject asked more than once is a tower, standing in a
district for its topic (Housing, Planning, Roads and parking...). Its height is how many requests were about it, and
the lit part is how many matched an earlier answer the day they arrived. Click a tower and the camera flies to it,
lists its requests and opens the one still to answer, a round-robin's first request first, or offers to publish its
answer once to the disclosure log. One press shows **Barnet's real log**: 9,049 requests, with the share a judged
sample found (about 36%) beside the app's suggestions (56%). Matched floors come in two greens: the darker share is
what a judged sample found right, about 6 in 10. **Play the years** grows the city request by request from 2022 to
2026, and **Try to stump Barnet** searches all 9,049 real requests for any question you type. The app suggests and the
officer decides. It runs in the sandbox, in light and [dark](docs/img/city-dark.png), and a list of the tallest towers
works from the keyboard.

| | |
|---|---|
| ![AI check](docs/img/ai-check.png) | **Answer first, AI check beside it.** A request opens on its verdict: asked and answered before, by which request, and one button to draft from it. Through Forge LLMs, Claude lists what the new request asks for and ticks what the earlier answer covers ("2 of 4 parts answered before · 2 new"). The draft answers the old parts and leaves a gap for each new one, and **Ask the teams** sends each new part to the team that holds it as a Jira sub-task, due before the legal date. **Rewrite in plain English** tidies a draft letter and is accepted only if every date, number and reference survives. The model runs on Atlassian's platform, and the app works the same without it. |
| ![Draft from the earlier answer](docs/img/draft.png) | **Answer from what's already out there, and send what's new to its team.** One press drafts the response in the law's own terms: a re-send of what was released, the same refusal (with a reminder to weigh the public interest again for a qualified exemption), or, when settings say the disclosure log is public, a pointer to it (UK FOIA s.21, EIR reg 6(1)(b), FOISA s.25, the US reading room). Each new part gets a gap, and the letter can't be sent until it's filled. **Ask the teams** makes a Jira sub-task for each new part, routed to the team that holds it and due five working days before the legal date, and a workflow check keeps the request open until they're done. A round-robin of twelve is answered once and sent to all twelve. |
| ![Repeat map timeline](docs/img/repeat-map.png) | **The timeline.** The same year as lanes: each lane is a subject asked more than once, and each arc runs from a request back to the earlier answer it could have reused, using only answers given before it arrived. **Replay it** draws it month by month. The hours figure uses the published average cost of a request, and the team can change it in settings. |
| ![Portal](docs/img/portal.png) | **Before they ask.** On the customer portal's request form, people search what's already published and read it before they send a request; **This answers my question** saves the request and the desk counts it. A year that isn't published yet is named, so nobody takes last year's figures for this year's. Requesters see where their own request is and when it's due. Portal code only ever returns published answers. Ask two things at once and it says which one is already answered and which to keep in the request. |
| ![Rovo](docs/img/rovo.png) | **Records Officer, a Rovo agent.** "Are we on track with our deadlines?" gives the rate, its band and the requests that decide it. "Draft everything that's ready" drafts the ready pile, privacy-checks each letter and saves them as internal notes once you say yes. On a request it finds earlier answers, explains the deadline rule by rule and drafts the reply. It never sends or publishes, and it never sees who asked. Asked "Can we refuse FOI-63 on cost?", it checks the plan against earlier answers. The same twelve tools are an MCP server. |

<details>
<summary>More of what it does: 10 more parts, each with a screenshot</summary>

| | |
|---|---|
| ![Asked before](docs/img/asked-before.png) | **Asked before, on every request.** Earlier answers that look like this request, best first, with what was released, the exemptions used, the words that matched and the years each answer covers. Labelled *Answered before*, *Partly answered* ("covers 2021–2024; 2025 is new"), *Same question, other years* or *Related*. Matching only suggests; the officer decides. |
| ![How other councils answered](docs/img/elsewhere.png) | **How other councils answered.** Add a neighbouring council's published log and each request shows what they did with the same question: Ashmere released it in part, Fenmoor refused it under s.31. Guidance for a consistent decision, never a draft. |
| ![Privacy check](docs/img/privacy.png) | **Privacy check before anything goes out.** Before a letter is sent or an answer published, names, phone numbers, emails, addresses and other personal details about anyone other than the requester are found (by pattern, and by the AI check for names), shown crossed out, and replaced with a note on one press. |
| ![A request's history](docs/img/history.png) | **A record of how each request was handled.** Under the deadline, **History** lists every step and who took it: when it arrived and what it matched, each clock stop, drafts, how many personal details the privacy check removed, the reply and its exemptions, and publishing. It's built from what the app already keeps, so a review or the regulator can see how a request was handled. |
| ![Draft all](docs/img/draft-all.png) | **Draft all.** Every open request an earlier answer covers, drafted at once from that answer, each with what the privacy check found, and saved as internal notes after one yes. Requesters see nothing until the officer sends each one. |
| ![Deadlines](docs/img/deadlines.png) | **Deadlines, rated with the ICO's bands.** The share of requests answered within 20 working days over the last 12 months, rated Good, Adequate or Unsatisfactory with the bands in the ICO's FOI self-assessment toolkit. It names the requests this week that decide the band, what the rate becomes if they go late, and a 20-working-day strip with bank holidays marked, so a round-robin landing after Christmas is seen in time. Below it, any answer from the last year that refused what an earlier answer had released. |
| ![Likely soon](docs/img/likely-soon.png) | **Likely soon.** Some subjects come back at the same time every year. The desk names up to three asked around this date in each of the last two years and not yet this year, with three years of asks stacked so they line up in one column, when the next is expected, and last year's answer with a button to publish it first. Backtested on both councils' real logs: subjects picked this way came back on time about 2.5 times as often as others ([the write-up](docs/proof/SEASONS.md)). |
| ![Context panel](docs/img/context.png) | **Known before anyone opens it.** A label in the request's right-hand panel says *Asked before*, *Round-robin of 12*, *Answered* or *Overdue*, worked out on the site without a click. Inside: the legal deadline, the earlier answer and one button that drafts the reply in a large dialog. |
| ![Your own log on the repeat map](docs/img/own-log.png) | **Your own log, mapped.** Below the map, any council can drop in a CSV export of its own FOI log and see its own repeat map in seconds, built the same way: each request checked only against answers given before it arrived. Columns are guessed and can be changed; the file is read in the browser and nothing is uploaded or saved. A fictional three-year sample log is one press away. The same replay on Barnet's real log is in [the results](docs/proof/RESULTS.md). |
| ![Labels in Jira's own queue](docs/img/arrival.png) | **Matched the moment it arrives.** When a request is filed, a Forge trigger sets Jira's Due date to the legal deadline, adds the label `answered-before`, `partly-answered` or `round-robin`, and leaves one internal note naming the earlier answer, so the team sees it in Jira's own queue before anyone opens the app. The requester sees nothing. To try it, **Send a test request** in settings, or **Send** on the sandbox portal: it lands on the desk marked *New today*, already matched and ready to draft. |

</details>

And underneath:

- **The legal clock** (`src/engine/clock.js`): due dates in working days with each law's own rules and holidays. UK FOIA
  and EIR (bank holidays in any part of the UK, as s.10(6) says), Scotland's FOISA, US FOIA (federal holidays, tolling,
  unusual circumstances) and Germany's IFG. Clarification, fee notices and extensions re-time the request, and every
  line of the explanation cites the rule it applied. Jira's Due date field is kept in step, so queues, filters and SLAs
  see the legal deadline. Dates are operational deadlines, not legal advice: see [docs/LEGAL_NOTES.md](docs/LEGAL_NOTES.md).
- **Refusing what was released before** (`src/engine/consistency.js`): as an officer records a refusal, the panel
  checks it against earlier answers to the same question. Red ("hard to defend") only for the same question about the
  same years; amber, a check, otherwise. Tested on Camden's real log, where none of 40 flagged cost refusals turned out
  to repeat a released answer, which is why most warnings are amber: [the write-up](docs/proof/CONSISTENCY-CAMDEN.md).
- **How other councils answered** (`src/engine/neighbours.js`): add a neighbouring council's published disclosure log
  in settings and each request shows how they answered the same question: Ashmere released it, Fenmoor refused under
  s.31. The desk marks requests with nothing of your own to reuse but an answer next door. Guidance only, never a
  draft. On real logs, about one Barnet request in five had already been answered by Camden:
  [the write-up](docs/proof/NEIGHBOURS.md).
- **Records desk** (project page): open requests by legal deadline, what's due this week, which were asked before,
  round-robins to answer once, subjects asked three times with nothing published, with a Publish button, and
  subjects likely to come back soon because they come back at this time every year.
- **Disclosure log**: publishing creates a page in a Confluence space after the officer has seen exactly what it will
  say. Who asked is never published.
- **Proof of release** (`src/engine/receipt.js`): every reply carries a fingerprint of what was released, logged in an
  append-only release log. The published page shows each kept sentence with its salt and only a hash for each removed
  personal detail, so anyone can rebuild the fingerprint and see the page is word for word what was sent, with nothing
  changed but what's marked removed: [how it works](docs/PROOF-OF-RELEASE.md).
- **Demo loader** (Settings page): creates the fictional Wrenmouth City Council's service project, request type,
  82 requests with their dates and answers, a disclosure log space with six published answers, and two fictional
  neighbouring councils' published answers.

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
   plain English**, then **Send to requester**: the privacy check crosses out the staff member's details. Press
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
  map, compliance, privacy, AI prompts and checks).
- `src/`: Forge functions (resolver handlers, Rovo actions, portal, publish, demo loader).
- `test/fakeAtlassian.js`: the in-memory Jira, Service Management and Confluence that the tests and the sandbox use.
- `docs/proof/`: the pre-registered real-data tests on Barnet's and Camden's logs, the judged pairs and the scripts that run them.
- `scripts/a11y/`: axe-core WCAG 2.2 AA checks on 16 screens in both themes (0 violations), plus keyboard and
  reduced-motion checks.
- `docs/video/`: the demo video's intro and outro clips and the script that renders them.
- `docs/DEMO_SCRIPT.md`, `docs/DEVPOST.md`, `docs/SUBMISSION_CHECKLIST.md`: the video script and the submission.

CI runs the tests and both builds on every pull request. Wrenmouth City Council and everyone in it are fictional.

## License

MIT

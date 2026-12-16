# Asked & Answered

A public-records request desk for Jira Service Management. Every Freedom of Information request is checked against
everything you've already released, and every answer you release stops the next identical request before it's filed.

Built for Atlassian Codegeist 2026, Apps for Specialized Industries. Runs entirely on Atlassian: no data leaves the site.

**Try it without a site:** the [browser sandbox](https://te-tee.github.io/asked-and-answered/) runs the real backend and
UI against an in-memory Jira, with a seven-step tour of the demo story.

![Records desk](docs/img/desk.png)

## Why

Public bodies answer more information requests every year, and many of them have been asked and answered before.
The US government received a record 1,707,197 FOIA requests in fiscal year 2025, up 13.7%
([DOJ Office of Information Policy](https://www.justice.gov/oip/blog/summary-fiscal-year-2025-annual-foia-reports-published)).
UK bodies monitored by the government received 94,526 FOI requests in 2025, up 14%
([GOV.UK](https://www.gov.uk/government/statistics/freedom-of-information-statistics-annual-2025/freedom-of-information-statistics-annual-2025-bulletin)).
A records team usually learns that a request is a repeat only when someone remembers it. Journalists send the same
request to every council at once (a round-robin), and subjects get asked again and again without anyone publishing
the answer.

## What it does

| | |
|---|---|
| ![Asked before](docs/img/asked-before.png) | **Asked before, on every request.** Earlier answers that look like this request, best first, with what was released, the exemptions used, the words that matched and the years each answer covers. Labelled *Asked and answered*, *Partly answered* ("covers 2021–2024; 2025 is new"), *Same question, other years* or *Related*. Matching only suggests; the officer decides. |
| ![Context panel](docs/img/context.png) | **Known before anyone opens it.** A label in the request's right-hand panel says *Asked before*, *Round-robin of 12*, *Answered* or *Overdue*, worked out on the site without a click. Inside: the legal deadline, the earlier answer and one button that drafts the reply in a large dialog. |
| ![Draft from the earlier answer](docs/img/draft.png) | **Answer from what's already out there.** One press drafts the response in the law's own terms: a pointer to the disclosure log (UK FOIA s.21, EIR reg 6(1)(b), FOISA s.25, the US reading room), a re-send of what was released, or the same refusal. Years the earlier answer doesn't cover are marked, and the letter can't be sent until they're filled. A round-robin of twelve is answered once and sent to all twelve. |
| ![Portal](docs/img/portal.png) | **Before they ask.** On the customer portal's request form, people search what's already published and read it before they send a request; **This answers my question** saves the request and the desk counts it. A year that isn't published yet is named, so nobody takes last year's figures for this year's. Requesters see where their own request is and when it's due. Portal code only ever returns published answers. |
| ![Rovo](docs/img/rovo.png) | **Records Officer, a Rovo agent.** "What's due this week, and what's been asked before?" reads the whole desk in one call. On a request it finds earlier answers, explains the deadline rule by rule and drafts the reply. It never sends or publishes, and it never sees who asked. The same tools are an MCP server. |
| ![Replay](docs/img/replay.png) | **Replay: what it would have found.** Every request in the project replayed on the day it arrived, using only answers given before that day. A month-by-month chart shows how many were already answered the day they arrived. The real-data test on a council's published request log is [pre-registered](docs/proof/PREREGISTRATION.md). |
| ![Try it on your own log](docs/img/import.png) | **Try it on your own log.** Any council can drop in a CSV export of its own FOI log and see the same replay, right in the page. Columns are guessed and can be changed; nothing is uploaded or saved. |

And underneath:

- **The legal clock** (`src/engine/clock.js`): due dates in working days with each law's own rules and holidays. UK FOIA
  and EIR (bank holidays in any part of the UK, as s.10(6) says), Scotland's FOISA, US FOIA (federal holidays, tolling,
  unusual circumstances) and Germany's IFG. Clarification, fee notices and extensions re-time the request, and every
  line of the explanation cites the rule it applied. Jira's Due date field is kept in step, so queues, filters and SLAs
  see the legal deadline. Dates are operational deadlines, not legal advice: see [docs/LEGAL_NOTES.md](docs/LEGAL_NOTES.md).
- **Records desk** (project page): open requests by legal deadline, what's due this week, which were asked before,
  round-robins to answer once, and subjects asked three times with nothing published, with a Publish button.
- **Disclosure log**: publishing creates a page in a Confluence space after the officer has seen exactly what it will
  say. Who asked is never published.
- **Demo loader** (Settings page): creates the fictional Wrenmouth City Council's service project, request type,
  82 requests with their dates and answers, and a disclosure log space with six published answers.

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
    Actions[7 actions: src/rovo.js]
    Engine[engine: clock, matcher, groups, draft, replay]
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
```

- **Forge Custom UI** (React 18, Vite) for the issue panel, the issue context panel, project page, admin page and two portal modules; one
  **resolver** function behind them.
- **Everything is stored in the site itself.** Team settings are a Forge app property. Each request's record (clock
  events, what was released, which earlier answer it came from and why, round-robin group, publication) is the
  `aa.request` issue property, indexed through `jira:entityProperty` so JQL can find it. Published answers are
  Confluence pages. There is no external storage and no call to anywhere outside Atlassian, so the app is built to
  qualify for Runs on Atlassian.
- **People only see what they can browse.** Officer screens and Rovo actions read as the user. The app writes only its
  own properties, and only after a read as the user proved access. Portal code runs as the app and returns only
  published answers. When an MCP client can't act as the user yet, a single request is read as the app only after Jira's
  permission check says the caller can browse it; desk-wide reads never fall back.
- **Matching is deterministic and explainable** (`src/engine/matcher.js`, `text.js`): requests become bags of concepts
  ("parking fines" = "PCNs" = "penalty charge notices", synonyms, light stemming, FOI boilerplate dropped), compared by
  TF-IDF cosine with the title weighted double and years compared separately. No model call, no data sent anywhere,
  and every match shows the words it matched on.

| Module | Manifest | Code |
|---|---|---|
| Issue panel | `jira:issuePanel` | `ui/src/views/Panel.jsx`, `src/service.js`, `src/answer.js` |
| Context panel and its lozenge ("Asked before", "Round-robin of 12", "Overdue") on every request, draft in a modal | `jira:issueContext` | `ui/src/views/Context.jsx`, `src/context.js` |
| Records desk and replay | `jira:projectPage` | `ui/src/views/Desk.jsx`, `Proof.jsx`, `src/desk.js`, `src/proof.js` |
| Replay on your own log (CSV read in the browser, nothing uploaded) | `jira:projectPage` | `ui/src/components/ImportReplay.jsx`, `src/engine/csv.js` |
| Settings and demo loader | `jira:adminPage` | `ui/src/views/Admin.jsx`, `src/seed/` |
| Portal search before sending | `jiraServiceManagement:portalRequestCreatePropertyPanel` | `ui/src/views/PortalCreate.jsx`, `src/portal.js` |
| Portal "when to expect a reply" | `jiraServiceManagement:portalRequestDetail` | `ui/src/views/PortalDetail.jsx` |
| Records Officer agent | `rovo:agent` | `rovo/prompt.txt`, `src/rovo.js` |
| Skills | `rovo:skill` ×3 | `skills/answer-from-earlier`, `skills/weekly-records-review`, `skills/clear-the-ready-pile` |
| MCP server | `rovo:mcp` | the same eleven actions |
| Actions | `action` ×11 | read: `find-asked-before`, `search-answers`, `desk-summary`, `request-clock`, `draft-response`, `deadline-forecast`, `ready-drafts`, `privacy-check`; internal changes after the user says yes: `save-draft-note`, `save-ready-drafts`, `record-clock-event` |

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
npm test                            # 106 tests, no site needed
npm run build                       # builds the Custom UI into ui/dist

forge register                      # once: gives the app your own id (rewrites app.id in manifest.yml)
forge deploy -e development
forge site provision                # once: your demo site, or the one you already have
forge install -d -p Jira -e development
forge install -d -p Confluence -e development   # the disclosure log is written to Confluence
forge eligibility -e development    # checks Runs on Atlassian
```

To install on a site of your own instead, replace `-d` with `-s your-site.atlassian.net`. That site needs Jira Service
Management, Confluence and, for the agent, Rovo. After changing the manifest, run `forge deploy -e development` again,
then `forge install -d -p Jira -e development --upgrade` and the same for Confluence.

Then, on the site:

1. **Jira settings > Apps > Asked & Answered > Load the demo.** It creates the Wrenmouth Information Requests project
   (key FOI), the "Information request" request type, 82 requests and the Wrenmouth FOI Disclosure Log space, with
   progress as it goes. When it's done it links three requests to start with.
2. Open the project and choose **Records desk** in its sidebar.
3. Open any request: the **Asked & Answered** panel is on the right.
4. Open the project's portal and choose **Information request** to see the search before sending.
5. Open Rovo chat, choose **Records Officer** under agents and ask "What's due this week, and what's been asked before?"

To let others install it, open the app in the [developer console](https://developer.atlassian.com/console/myapps/),
go to **Distribution**, start sharing and copy the installation link.

## Test it as a judge

With the demo loaded:

1. **Records desk**: open requests by legal deadline. The round-robin of twelve shows as one row.
2. **"All consultant contracts signed in 2025"** (linked from the loader): the right-hand panel says *Asked before*, and the panel under the description shows the same request answered
   earlier as *Asked and answered*. Press **Draft answer from FOI-…**, read the letter, and press **Send to requester**, then **Send now**.
3. **"Cyber attacks on the council 2021-2025"**: one of twelve near-identical requests. The earlier answer covers
   2020–2024, so the draft marks 2025 as missing. Fill it in, tick **Then send the same answer to the other 11
   requests in this round-robin**, and send.
4. **Desk, "Asked three times or more, nothing published"**: pothole compensation. Press **Publish to disclosure log**,
   check the preview and publish: a page appears in the Confluence space, without anyone's name.
5. **Portal, Information request**: type "parking fines 2025". The published answer shows before a request is sent;
   press **This answers my question**. Then try "parking fines 2027": the portal says 2027 isn't published yet.
6. **Rovo, Records Officer**: "What's due this week, and what's been asked before?", then on a request "When is this
   due, and why?"
7. **Desk, "Replay: what it would have found"**: every request replayed with only the answers known the day it arrived.
   At the end, **Try it on your own log** takes a CSV export of any FOI log.

The [browser sandbox](https://te-tee.github.io/asked-and-answered/) runs the same tour without a site.

## Develop

```bash
npm test                            # engine and backend tests against an in-memory Jira and Confluence
npm --prefix ui run sandbox         # the sandbox in your browser
npm --prefix ui run build:sandbox   # static build in ui/sandbox-dist (what GitHub Pages serves)
```

- `src/engine/`: pure logic, no Atlassian calls (clock, holidays, laws, matcher, groups, draft, disclosure, replay).
- `src/`: Forge functions (resolver handlers, Rovo actions, portal, publish, demo loader).
- `test/fakeAtlassian.js`: the in-memory Jira, Service Management and Confluence that the tests and the sandbox use.
- `docs/proof/`: the pre-registered real-data test and the script that runs it.
- `docs/DEMO_SCRIPT.md`, `docs/DEVPOST.md`, `docs/SUBMISSION_CHECKLIST.md`: the video script and the submission.

CI runs the tests and both builds on every pull request. Wrenmouth City Council and everyone in it are fictional.

## License

MIT

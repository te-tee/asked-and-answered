# Asked & Answered

A public-records request desk for Jira Service Management. Every Freedom of Information request is checked against
everything you've already released, and every answer you release stops the next identical request before it's filed.

Built for Atlassian Codegeist 2026 (Apps for Specialized Industries).

> Work in progress, built milestone by milestone. Each milestone is its own pull request; merge them in order.

## What's in so far

- **The legal clock** (`src/engine/clock.js`): due dates in working days with each law's own rules and holidays.
  UK FOIA and EIR (bank holidays in any part of the UK, as s.10(6) says), Scotland FOISA, US FOIA (federal holidays,
  tolling, unusual circumstances) and Germany's IFG (one calendar month). Clarification, fees notices and extensions
  re-time the request, and every line of the explanation cites the rule it applied.
- **Holiday calendars** computed from rules for any year (`src/engine/holidays.js`), checked against GOV.UK and OPM.
- **Issue panel** with the clock, and **settings** (default law, time zone, office closures). The clock also keeps
  Jira's own Due date field in step, so queues, filters and SLAs see the legal deadline.
- **"Asked before" matching** (`src/engine/matcher.js`, `src/engine/text.js`): deterministic and explainable. Each
  request becomes a bag of concepts (phrases like "parking fines" = "PCNs" = "penalty charge notices", synonyms,
  light stemming, FOI boilerplate dropped), compared by TF-IDF cosine with the title weighted double. Years are
  compared separately, calendar and financial, so a match is labelled *Asked and answered*, *Partly answered*
  ("covers 2021–2024; 2025 is new"), *Same question, other years* or *Related*, with the shared words highlighted.
  Matching only suggests; the officer decides.
- **Round-robin and repeat detection** (`src/engine/groups.js`): near-identical requests arriving within three weeks
  form one group to answer once; subjects asked again and again form repeat clusters (a round-robin counts once),
  and a cluster with three asks and nothing published is a "publish it" candidate (the US FOIA rule of three).
- **"Asked before" on every request** (issue panel): earlier answers that look like this request, best first, with
  what was released, the exemptions used, the matched words highlighted and the years each answer covers. An earlier
  round-robin shows once. The panel also says when the request is part of a round-robin now, and when its subject
  has been asked three times with nothing published.
- **Records desk** (project page): open requests by legal deadline, what's due in the next seven days, which were
  asked and answered before, round-robins to answer once, and subjects to publish. A round-robin shows as one row.
- **Answer from what's already out there** (issue panel): one press drafts the response from the earlier answer, in
  the law's own terms (`src/engine/draft.js`). A published answer gets a pointer to the disclosure log under UK FOIA
  s.21, EIR reg 6(1)(b), FOISA s.25 or the US reading room; an unpublished one re-sends what was released, with the same
  exemptions; a refusal repeats the same position. When the earlier answer doesn't cover every year asked for, the draft
  marks the gap and can't be sent until it's filled. Every letter ends with the requester's review and appeal rights.
  The officer edits the letter and sends it as a portal reply (or keeps it as an internal note); the request records
  what was released, which earlier answer it came from and why it matched, and who decided.
- **Round-robins answered once**: send the first request's letter, then the same answer goes to the other eleven,
  each addressed to its own requester and reference.
- **Record the answer** for requests answered another way, with the law's exemption checklist.
- **Disclosure log** (`src/publish.js`): publishing an answer creates a page in the team's Confluence disclosure log
  space, after the officer has seen exactly what it will say. Who asked is never published. The desk shows subjects
  asked three times with nothing published, with a Publish button, and the log's latest entries.
- **Portal deflection** (`src/portal.js`): on the customer portal's "Information request" form, people can search what's
  already published and read it before they send a request; each request's page tells the requester when to expect a
  reply. Portal code runs as the app and only ever returns published answers. The desk counts how often the portal
  showed a published answer and how often one was opened.
- **Rovo agent "Records Officer"** (`src/rovo.js`, `rovo/prompt.txt`): ask "What's due this week, and what's been
  asked before?" and it reads the desk; ask "Has this been asked before?", "When is this due, and why?" or "Draft a
  reply from the earlier answer" on a request and it calls the same code the panel uses. Seven actions: five read
  (`find-asked-before`, `search-answers`, `desk-summary`, `request-clock`, `draft-response`) and two that only change
  a request internally after the user says yes (`save-draft-note` as an internal note, `record-clock-event` for a
  clarification, fee or extension date). The agent never sends a letter to a requester and never publishes: those
  stay on the officer's buttons in the panel. Requester names are kept out of everything the agent sees.
- **Rovo skills** (`skills/`): `answer-from-earlier` (match, deadline, draft, optional note) and
  `weekly-records-review` (the weekly meeting from one desk call), attached to the agent as `rovo:skill` modules.
- **MCP server** (`rovo:mcp`): the same seven tools for MCP clients such as Claude Code or Rovo Dev. Tools run as the
  user; when a client can't act as the user yet, a request is read as the app only after Jira confirms the caller can
  browse it, and desk-wide reads don't fall back at all.
- **Replay: what it would have found** (Records desk tab, `src/engine/replay.js`): every request in the project
  replayed on the day it arrived, using only answers given before that day: how many had an earlier answer, how many
  could have been pointed to a published one, round-robins, and subjects that reached three asks, with a timeline.
  On the demo it is labelled as an illustration. The real-data test is pre-registered in
  [docs/proof](docs/proof/README.md) and its result is shown beside it once run.
- **Demo loader** (Settings page): creates the Wrenmouth service project, an "Information request" request type and
  82 requests with their dates, requesters and answers, and a disclosure log space with six answers already
  published, step by step with progress. Loading again replaces only what
  the loader made.
- **Browser sandbox** (`ui/sandbox`): the real backend code and UI running against the in-memory Jira the tests use,
  with the demo loaded by the real loader. A seven-step tour walks the demo story; a Rovo page runs the Records
  Officer's real actions and shows what they return; Reset starts again. `npm --prefix ui run sandbox` to try it, and
  `.github/workflows/pages.yml` publishes it to GitHub Pages from main.
- **Demo world** (`src/seed/scenario.js`): Wrenmouth City Council (fictional), 60 answered requests and 22 open ones,
  dated relative to the day it's loaded. The tests use it to keep the matcher honest: true repeats, the same question
  for other years, and subjects that share words but aren't the same question.

## Develop

```bash
npm install
npm test                      # engine + backend tests (in-memory Jira, no site needed)
npm --prefix ui install
npm run build                 # builds the Custom UI into ui/dist
```

Deploy steps come with the last milestone.

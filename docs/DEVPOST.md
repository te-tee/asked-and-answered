# Devpost submission text

Copy each section into the matching Devpost field. Fill in the two links marked TO FILL once you have them.

- **Project name:** Asked & Answered
- **Tagline:** Every FOI request checked against everything you've already released, right in Jira Service Management.
- **Category:** Apps for Specialized Industries
- **Bonus prizes:** Best Rovo Agent (rovo:agent with two rovo:skill modules and seven actions); Best app with Atlassian
  MCP (rovo:mcp server with the same seven tools, combined with skill.md files)
- **Video:** TO FILL (public YouTube link)
- **Installation link:** TO FILL (developer console > Distribution)
- **Code:** https://github.com/te-tee/asked-and-answered
- **Try it without a site:** https://te-tee.github.io/asked-and-answered/

## Inspiration

Freedom of Information requests are rising fast. The US government received a record 1,707,197 FOIA requests in fiscal
year 2025, up 13.7% (DOJ Office of Information Policy). UK bodies monitored by the government received 94,526 FOI
requests in 2025, up 14% (GOV.UK). Records teams answer many of the same questions again and again: journalists send
one request to every council at once, and popular subjects come back every year. Whether anyone notices depends on
someone remembering. Many of these teams already run their requests in Jira Service Management, so the memory belongs
there.

## What it does

Asked & Answered turns a Jira Service Management project into a records desk.

- **Asked before, on every request.** Each new request is matched against every earlier answer: what was released,
  the exemptions used, the words that matched and the years each answer covers. A label in the request's right-hand
  panel ("Asked before", "Round-robin of 12", "Overdue") says it before anyone opens anything, and a one-line summary
  on top says what to do. Matching only suggests; the officer decides.
- **A desk that opens on what's ready.** The records desk leads with the requests an earlier answer already covers,
  soonest deadline first, each with its draft one press away.
- **Answer from what's already out there.** One press drafts the response in the law's own terms: a pointer to the
  published answer (UK FOIA s.21, EIR reg 6(1)(b), Scotland's FOISA s.25, the US reading room), a re-send of what was
  released, or the same refusal. Years the earlier answer doesn't cover are marked and must be filled before sending.
- **Round-robins answered once.** Near-identical requests arriving together are grouped; one answer goes to all of
  them, each to its own requester.
- **Rule of three.** Subjects asked three times with nothing published are flagged, and publishing creates a page in a
  Confluence disclosure log after the officer sees exactly what it says. Who asked is never published.
- **Before they ask.** On the customer portal, people see published answers while they type their request, and can
  say "This answers my question" instead of sending one; the desk counts it. A year that isn't published yet is named,
  so nobody reads last year's figures as this year's. Requesters see their own request's progress and due date.
- **The legal clock.** Deadlines in working days for UK FOIA and EIR, Scotland's FOISA, US FOIA and Germany's IFG, with
  holidays, clarification, fees and extensions, and every line of the explanation citing its rule. Jira's Due date
  stays in step so queues and SLAs follow the law. These are operational deadlines, not legal advice.
- **Records Officer, a Rovo agent.** "What's due this week, and what's been asked before?" reads the whole desk in one
  call; on a request it finds earlier answers, explains the deadline and drafts the reply. It never sends or publishes,
  and requester names never reach it.
- **Replay, and on your own log.** Every request replayed on the day it arrived, with only the answers known that day,
  to show what the desk would have caught. Any council can run the same replay on a CSV export of its own log, right in
  the page: nothing is uploaded or saved.

## How we built it

Asked & Answered is a Forge app with Custom UI (React and Vite): a Jira issue panel, an issue context panel with a
status label worked out by a dynamic-properties function, a project page (the Records desk),
an admin page with a demo loader, and two Jira Service Management portal modules. One resolver function serves the UI,
and seven action functions serve Rovo and MCP. The core is a set of pure modules with no Atlassian calls: the legal
clock and holiday calendars computed from rules, a deterministic TF-IDF matcher with an FOI-specific concept
dictionary and year comparison, round-robin and repeat grouping, draft letters per law, and the as-of replay.

All data stays in the site: settings in a Forge app property, each request's record in an indexed Jira issue property,
published answers as Confluence pages. There is no external storage and no outside call, so the app is built to qualify
for Runs on Atlassian. Officer screens and agent actions read as the user, so people only see requests they can browse;
the portal runs as the app and only returns published answers.

We tested against an in-memory Jira, Service Management and Confluence (106 tests), and the same fake runs the real
backend and UI in a browser sandbox on GitHub Pages so anyone can try it without a site.

## How it meets the requirements

- Built on Forge, with modules in Jira, Jira Service Management, Confluence (through its REST API) and Rovo.
- Rovo: `rovo:agent` Records Officer with conversation starters; two `rovo:skill` modules (`answer-from-earlier`,
  `weekly-records-review`, each a SKILL.md); seven `action` modules, five that read and two that change a request
  internally only after the user says yes.
- MCP: a `rovo:mcp` server exposing the same seven tools to MCP clients, paired with the skill.md files. When a client
  can't act as the user, a single request is read as the app only after Jira's permission check confirms the caller can
  browse it, and desk-wide reads never fall back.
- Built during the submission period, in a new repository with its full history.

## Challenges we ran into

- Legal deadlines are subtle: UK FOIA counts bank holidays in any part of the UK, US FOIA tolls the clock for
  clarification and fees, and extensions differ by law. Every rule is cited in the explanation and covered by tests.
- Telling "the same request" from "same subject, different years" from "shares words": years are compared separately
  so a 2021–2025 request against a 2020–2024 answer becomes *Partly answered*, with the gap marked in the draft.
- Keeping requester names away from the agent and out of published pages while still answering each requester.

## Accomplishments that we're proud of

- An answer for twelve requesters from one press, with nobody's name leaking into the shared text.
- Every match and every deadline explains itself.
- A pre-registered test on a real council's published request log, written down before the data was run.

## What we learned

Explainable matching beats clever matching for public bodies: an officer has to defend the decision, so seeing the
matched words and years matters more than a score.

## What's next

- Run the replay on more published request logs and publish the results.
- More laws (Ireland, Australia, Canada, US states).
- Publishing the disclosure log to a public website from Confluence.

## Built with

Forge, Jira Service Management, Jira, Confluence, Rovo, MCP, React, Vite, Node.js

## Testing instructions (for the judges' field)

1. Install with the installation link on a site with Jira Service Management, Confluence and Rovo.
2. Jira settings > Apps > Asked & Answered > **Load the demo**. It takes a minute or two and creates the fictional
   Wrenmouth City Council project (key FOI), 82 requests and a disclosure log space.
3. Records desk (project sidebar): **Ready to answer from an earlier answer** lists six requests, soonest deadline
   first; the round-robin of twelve shows as one row.
4. "All consultant contracts signed in 2025": the right-hand Asked & Answered panel says *Asked before*, and the panel
   under the description shows the earlier answer. Press **Draft answer from FOI-…**, then **Send to requester** and
   **Send now**.
5. "Cyber attacks on the council 2021-2025": fill the marked 2025 gap, tick the box to send to the other 11, send.
6. Desk: pothole compensation under "Asked three times or more, nothing published": **Publish to disclosure log**.
7. Portal > Information request: type "parking fines 2025" and press **This answers my question**; then try
   "parking fines 2027".
8. Rovo chat > Records Officer: "What's due this week, and what's been asked before?"
9. Desk > **Replay: what it would have found**; at the end, **Try it on your own log** with any CSV export of an FOI
   log (or **Use the sample log**).

No site? https://te-tee.github.io/asked-and-answered/ runs the same steps against an in-memory Jira, with a tour.

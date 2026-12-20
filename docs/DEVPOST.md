# Devpost submission text

Copy each section into the matching Devpost field. Fill in the link marked TO FILL once you have it.

- **Project name:** Asked & Answered
- **Tagline:** Every FOI request checked against everything you've already released, right in Jira Service Management.
- **Cover image:** `docs/img/cover.png` (3:2). Gallery, in order: `desk.png`, `arrival.png`, `ai-check.png`,
  `privacy.png`, `draft-all.png`, `repeat-map.png`, `own-log.png`, `deadlines.png`, `rovo.png`, `portal.png`.
- **Category:** Apps for Specialized Industries
- **Bonus prizes:** Best Rovo Agent (rovo:agent with three rovo:skill modules and twelve actions); Best app with
  Atlassian MCP (rovo:mcp server with the same twelve tools, combined with SKILL.md files); Best Teamwork Graph
  Integration (a graph:connector that makes other councils' published answers findable in Rovo Search and Rovo Chat)
- **Video:** TO FILL (public YouTube link)
- **Installation link:** https://developer.atlassian.com/console/install/a6042d97-4407-4bbe-9670-d4ad8e6abf1e?signature=AYABeBq8jL1eh33wXbo1mfjZCWkAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB0UyTkIzON32efzm5wIzabAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDB44W%2B3PFwvh8hoSdwIBEIA7GApsNhSKTv6r%2FUBoQ42hEORmH61xfMKUmxCbIwbbYFf3ulqSPbU3JgE%2F2Fv%2FnxHM7OmhsO9LwL8n%2BAIAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEv8x6fojW4VF%2B3srx8D3P0AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM54q0mFaGYujjrUD4AgEQgDtYdu5sglNxOtTHJfr%2F7X%2BoyjEgWtQPEcHbJeUZmuewMLgKC0EyF0RU6uxrQZ2DXzgg0YPT6QOR9kQHRQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAZp8Aqr4MNqiV0DI5%2FP0BKkAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwKBOjlW9a3yfMjdXACARCAO0R9KWcpTiwUAm2zyMgBMFBz8u30v85s%2F1ShH3ig%2BNMPPb%2FhfaEku3oFGgLu3opI6QosnXo%2FA7Jpubn3AgAAAAAMAAAQAAAAAAAAAAAAAAAAACA20%2BQIW%2Fq%2BM7IFvhRNben%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI4zDcC58KXuf1l0GnGZ6UC53VmitBLwgVaJBt5qFPfoImUgtWadWo51k%2BbJipMW%2BTZLFYCFpfIzRd3XYZ58swFHq8%3D&product=confluence&product=jira
- **Code:** https://github.com/te-tee/asked-and-answered
- **Try it without a site:** https://te-tee.github.io/asked-and-answered/

## Inspiration

Freedom of Information requests are rising fast. The US government received a record 1,707,197 FOIA requests in fiscal
year 2025, up 13.7% (DOJ Office of Information Policy). UK bodies monitored by the government received 94,526 FOI
requests in 2025, up 14% (GOV.UK). Records teams answer many of the same questions again and again: journalists send
one request to every council at once, and popular subjects come back every year. When we replayed one London council's
published log, about a third of its requests had been answered before. Whether anyone notices depends on
someone remembering. Many of these teams already run their requests in Jira Service Management, so the memory belongs
there.

## What it does

Asked & Answered turns a Jira Service Management project into a records desk.

- **The records desk opens on the point.** "17 of 22 open requests can be answered from an earlier answer", the ready
  ones listed soonest deadline first, each beside the answer it can reuse.
- **Matched the moment it arrives.** When a request is filed, the app sets Jira's Due date to the legal deadline,
  labels it `answered-before`, `partly-answered` or `round-robin`, and leaves one internal note naming the earlier
  answer. The team sees it in Jira's own queue before anyone opens the app; the requester sees nothing.
- **The repeat map.** The year at a glance: in the demo council, 31 of 82 requests had already been answered the day
  they arrived, about 166 hours of officer time. Each arc runs from a request back to the earlier answer it could have
  reused, using only answers given before it arrived.
- **Likely soon.** Some subjects come back at the same time every year. The desk names the few asked around this date
  in each of the last two years and not yet this year, and offers last year's answer to publish first. Backtested on
  both councils' real logs with a rule fixed beforehand: those subjects came back on time about 2.5 times as often as
  others (43% against 17% at Barnet, 29% against 11% at Camden).
- **The Repeat City.** The same subjects in 3D: one tower per subject in a district for its topic, its height the
  number of requests and its lit part the ones that matched an earlier answer. One press shows Barnet's real log as a
  city, with the share judged on a sample (about 36%) beside the app's suggestions (58%): the app suggests, the officer
  decides. Click a tower to fly to it, read its requests and publish its answer once to the disclosure log.
- **Question by question.** A request of several questions is checked one question at a time: "1 of 3 answered
  before, 2 new". The draft answers the known ones and leaves a gap for each new one, which goes to the team that holds
  it (Highways, Finance, Housing) as a Jira sub-task with the question only and an internal due date.
- **Asked before, on every request.** Each new request is matched against every earlier answer: what was released,
  the exemptions used, the words that matched and the years each answer covers. A label in the request's right-hand
  panel ("Asked before", "Round-robin of 12", "Overdue") says it before anyone opens anything. Matching only suggests;
  the officer decides.
- **AI check, with Claude on Atlassian.** Through Forge LLMs, the app lists what the new request asks for and ticks
  what the earlier answer covers. A plain-English rewrite of the letter is accepted only if every date, number and
  reference survives. The model runs on Atlassian's platform, and the app works the same without it.
- **How other councils answered.** Add a neighbour's published disclosure log in settings, and each request shows how
  they answered the same question: Ashmere released it, Fenmoor refused under s.31. Round-robins reach every council,
  so someone has often answered first. On real logs, about one Barnet request in five had already been answered by
  Camden (titles only, 40 pairs judged, 95% interval 16% to 31%). Shown as guidance, never drafted from.
- **Answer from what's already out there.** One press drafts the response in the law's own terms: a pointer to the
  published answer once the log is public (UK FOIA s.21, EIR reg 6(1)(b), Scotland's FOISA s.25, the US reading room),
  a re-send of what was released, or the same refusal. Years the earlier answer doesn't cover, and figures that stopped
  part way ("to date", "Jan–Jun"), are marked and must be filled before sending.
- **Privacy check before anything goes out.** Names, phone numbers, emails and addresses of anyone other than the
  requester are found in a letter or a disclosure-log page, crossed out, and replaced with a note on one press.
- **Draft all.** Every request an earlier answer covers, drafted at once, each privacy-checked, saved as internal notes
  after one yes.
- **Round-robins answered once.** Near-identical requests arriving together are grouped; one answer goes to all of
  them, each to its own requester.
- **Deadlines, rated with the ICO's bands.** The share answered within 20 working days over 12 months, rated Good,
  Adequate or Unsatisfactory as in the ICO's FOI self-assessment toolkit, with the requests this week that decide the
  band and a 20-working-day strip with bank holidays marked.
- **Rule of three.** Subjects asked three times with nothing published are flagged, and publishing creates a page in a
  Confluence disclosure log after the officer sees exactly what it says. Who asked is never published.
- **Before they ask.** On the customer portal, people see published answers while they type their request, and can
  say "This answers my question" instead of sending one; the desk counts it. A year that isn't published yet is named.
- **The legal clock.** Deadlines in working days for UK FOIA and EIR, Scotland's FOISA, US FOIA and Germany's IFG, with
  holidays, clarification, fees and extensions, and every line of the explanation citing its rule. Jira's Due date
  stays in step so queues and SLAs follow the law. These are operational deadlines, not legal advice.
- **Records Officer, a Rovo agent.** "Are we on track?" gives the rate, its band and the requests that decide it.
  "Draft everything that's ready" drafts the pile, privacy-checks each letter and saves them once you say yes. It never
  sends or publishes, and requester names never reach it.
- **Other councils' answers, in Rovo.** Once an org admin connects the Teamwork Graph connector, every published
  answer the team imported from a neighbouring council's disclosure log is a document in Teamwork Graph. Anyone on the
  site can ask Rovo "how did other councils answer pothole compensation?" and get each council's outcome in its own
  words. Only published answers go in, readable by everyone, because they are public already.
- **Your own log, mapped.** Any council can drop a CSV export of its own FOI log under the repeat map and see its own
  repeats in seconds, each request checked only against answers given before it arrived. The file is read in the
  browser; nothing is uploaded or saved.
- **Works on your own requests, not only the demo.** Settings asks three things (where requests arrive, the request
  type, the Confluence space) and checks each. **Read past replies** reads the last public reply on every closed
  request, so years of answers sent before the app was installed are matched from day one.

## How we built it

Asked & Answered is a Forge app with Custom UI (React and Vite): a Jira issue panel, an issue context panel with a
status label worked out by a dynamic-properties function, a project page (the Records desk),
an admin page with a demo loader, two Jira Service Management portal modules, an issue-created trigger that matches
each request as it arrives, and an `llm` module for Claude through Forge LLMs. One resolver function serves the UI, and twelve action functions serve Rovo and MCP. The core is a set of pure modules with no Atlassian calls: the legal
clock and holiday calendars computed from rules, a deterministic TF-IDF matcher with an FOI-specific concept
dictionary and year comparison, round-robin and repeat grouping, draft letters per law, the as-of replay that also
draws the repeat map, the ICO-banded deadline forecast, and pattern-based privacy findings. The AI is a second opinion
on top: its answers are parsed strictly, cached on the issue until the text changes, and a rewrite that changes any
fact is thrown away.

All data stays in the site: settings in a Forge app property, each request's record in an indexed Jira issue property,
published answers as Confluence pages. The model runs on Atlassian's platform through Forge LLMs. There is no external
storage and no call outside Atlassian, so the app is built to qualify for Runs on Atlassian. Officer screens and agent actions read as the user, so people only see requests they can browse;
the portal runs as the app and only returns published answers. Request text is treated as untrusted: it can't break out
of the quoted block the AI reads, and the requester's name never reaches Rovo. The repository's `docs/SECURITY.md` lists
where every piece of data lives and why each permission is needed.

We tested against an in-memory Jira, Service Management and Confluence (more than 200 tests), and the same fake runs the real
backend and UI in a browser sandbox on GitHub Pages so anyone can try it without a site.

## How it meets the requirements

- Built on Forge, with modules in Jira, Jira Service Management, Confluence (through its REST API) and Rovo, and
  Claude through Forge LLMs.
- Rovo: `rovo:agent` Records Officer with conversation starters; three `rovo:skill` modules (`answer-from-earlier`,
  `weekly-records-review`, `clear-the-ready-pile`, each a SKILL.md); twelve `action` modules, nine that read and
  three that change a request internally only after the user says yes.
- MCP: a `rovo:mcp` server exposing the same twelve tools to MCP clients, paired with the skill.md files. When a client
  can't act as the user, a single request is read as the app only after Jira's permission check confirms the caller can
  browse it, and desk-wide reads never fall back. Because tool output can leave Atlassian, personal details a pattern
  can find (emails, phone numbers, addresses, ID and bank numbers) are removed from earlier answers and draft letters
  before they go; officers still see the full text in Jira. Tested from Claude Code as an external client: all twelve
  tools, the three that write only after a yes.
- Teamwork Graph: a `graph:connector` (Published FOI answers) built with `@forge/teamwork-graph`. Each published
  answer is an `atlassian:document` readable by everyone on the site; each council's answers are tagged so a removed
  or re-imported council leaves the graph cleanly, and an hourly `scheduledTrigger` carries on with a large log.
- Built during the submission period, in a new repository with its full history.

## Challenges we ran into

- Legal deadlines are subtle: UK FOIA counts bank holidays in any part of the UK, US FOIA tolls the clock for
  clarification and fees, and extensions differ by law. Every rule is cited in the explanation and covered by tests.
- Telling "the same request" from "same subject, different years" from "shares words": years are compared separately
  so a 2021–2025 request against a 2020–2024 answer becomes *Partly answered*, with the gap marked in the draft.
- Keeping requester names away from the agent and out of published pages while still answering each requester.
- Using AI without trusting it blindly: the AI check is labelled a second opinion, and the plain-English rewrite is
  checked fact by fact against the original before it's offered.

## Accomplishments that we're proud of

- An answer for twelve requesters from one press, with nobody's name leaking into the shared text.
- Every match and every deadline explains itself.
- A repeat map that makes the problem visible in one picture, built from the same replay that never peeks ahead.
- A pre-registered test on a real council's log. In the London Borough of Barnet's 10,744 published requests, an
  estimated 36% (95% interval 29% to 42%) asked for information the council had already sent, about 730 a year.
  Identical titles find 10%. The method was written down before the data was run, and the 100 judged pairs are
  published so anyone can re-judge them.
- A second council. Camden's log (4,347 requests replayed, from 6,266 published responses), run the same pre-registered way, gave about 20% (16% to 26%).
  Lower than Barnet, and reported as measured.
- Measured, then made stricter. The judged pairs showed most wrong matches shared a single title word, so a strong
  match now needs two. On fresh samples nobody tuned on, 60% of Barnet's and 58% of Camden's strong matches were
  right, up from 51% and 37%, at the cost of about 1 useful match in 10 shown as Related instead.
- A check judges can run. **Check this site** files a real request and waits for Jira's own trigger to match it, then
  ticks ten parts of the app on the installed site in about a minute, so a judge sees it working before reading on.
- A feature tested against itself. Before an officer refuses a request, the app checks the refusal against earlier
  answers. On Camden's log, none of 40 cost refusals it flagged repeated a released answer: they asked for finer
  detail or other years. So the warning is red only for the same question about the same years, and amber otherwise.
- Usable without a mouse or perfect sight. Every screen and the states behind each click (14 in all, light and dark)
  pass axe-core's WCAG 2.2 AA checks with no violations; every keyboard stop shows a focus ring, the repeat map's
  lanes open with Enter, and nothing moves when reduced motion is on. The scripts are in `scripts/a11y`.

## What we learned

Real data finds what tidy demo data hides. Barnet's log showed our repeat counter chaining look-alikes ("Housing
data" to "Repairs data" to "Pothole repairs") until one subject held 6,610 requests. We reported that measure as
failed, fixed the grouping so every request must match its subject's first ask, and kept the failing case as a test.

Explainable matching beats clever matching for public bodies: an officer has to defend the decision, so seeing the
matched words and years matters more than a score.

## What's next

- Run the replay on more councils' published logs, and have records officers judge the matches.
- More laws (Ireland, Australia, Canada, US states).
- Publishing the disclosure log to a public website from Confluence.

## Built with

Forge, Forge LLMs, Claude, Jira Service Management, Jira, Confluence, Rovo, MCP, React, Vite, Node.js

## Testing instructions (for the judges' field)

1. Install with the installation link on a site with Jira Service Management, Confluence and Rovo.
2. Jira settings > Apps > Asked & Answered > **Load the demo**. It takes a minute or two and creates the fictional
   Wrenmouth City Council project (key FOI), 82 requests and a disclosure log space. Under it, **Run the check**:
   ten ticks in about a minute show the live trigger, matching, drafting, deadlines and privacy check work on your site.
3. Records desk (project sidebar): 17 of 22 open requests can be answered from an earlier answer. Press
   **Draft all 6**, read the list, and save.
4. Settings > **Send a test request**, then the desk again: the new request is there, marked *New today*, already
   matched.
5. "All consultant contracts signed in 2025": the right-hand panel says *Asked before*, and the AI check shows what the
   earlier answer covers. Press **Draft answer from FOI-…**, then **Send to requester**: the privacy check removes a
   staff member's details. Then **Send now**.
6. "Cyber attacks on the council 2021-2025": fill the marked 2025 gap, tick the box to send to the other 11, send.
7. Records desk > **Repeat map**: 31 of 82 already answered. Press **Replay it**, then **Use a sample log** under it
   (or choose any CSV export of an FOI log).
8. Records desk > **Deadlines**: the on-time rate in the ICO's bands and what this week decides.
9. Desk > **Publish next**: pothole compensation, asked three times: **Publish to disclosure log**.
10. Portal > Information request: type "parking fines 2025" and press **This answers my question**; then try
    "parking fines 2027".
11. Rovo chat > Records Officer: "Are we on track with our deadlines?", then "Draft everything that's ready from
    earlier answers".

No site? https://te-tee.github.io/asked-and-answered/ runs the same steps against an in-memory Jira, with a guided tour in seven short chapters. The
AI results there are simulated; on a site they come from Claude through Forge LLMs.

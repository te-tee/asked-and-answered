# Devpost submission text

Copy each section into the matching Devpost field. Fill in the link marked TO FILL once you have it.

- **Project name:** Asked & Answered
- **Tagline:** Councils answer the same FOI questions again and again. Asked & Answered finds the earlier answer the moment a request lands and drafts the reply.
- **Cover image:** `docs/img/cover.png` (3:2). Gallery, in order: `city.png`, `desk.png`, `arrival.png`, `ai-check.png`,
  `readme/file-check.png`, `privacy.png`, `draft-all.png`, `repeat-map.png`, `own-log.png`, `deadlines.png`, `rovo.png`, `portal.png`.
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

**Councils answer the same Freedom of Information questions again and again. Asked & Answered stops that.**

In the London Borough of Barnet, requests rose by almost half from 2022 to 2025 and on-time answers fell from 95.9% to
91.6%. About 1 request in 3 asked for something the council had already sent someone else: about **4,550 officer
hours, about £114,000 a year, spent answering questions twice** (an estimate from published time and pay rates).

Asked & Answered finds the earlier answer the moment a request lands, question by question, drafts the reply from it,
leaves the officer only what's new, sends that to the right team, and publishes the answer so the next person finds it
before they ask. Reusing earlier answers could give Barnet back **about £57,000 a year**: one council, from its own
published log (an estimate, not a measured saving; sources in docs/proof/SAVINGS.md).

- **Spotted the moment it lands, question by question.** When a request is filed, it's matched against every earlier
  answer, labelled in Jira's own queue and given its legal due date before anyone opens it. Claude, on Atlassian
  through Forge LLMs, splits the request into what it asks and ticks what an earlier answer covers: "2 of 4 parts
  answered before · 2 new". The officer confirms the match or marks it not the same, and the desk counts how often
  officers agreed.
- **The reply drafted, the officer left only what's new.** One press drafts the letter in the law's own terms from
  the earlier answer, with a gap for each new part that must be filled before it can be sent. A privacy check crosses
  out anyone else's name, phone or email first. **Draft all** does every ready request at once, and a round-robin of
  twelve gets one answer.
- **Files checked before they go.** In 2023 a hidden sheet in an FOI reply exposed 9,483 Northern Ireland police officers
  and staff, and the regulator [fined the force £750,000](https://ico.org.uk/about-the-ico/media-centre/news-and-blogs/2024/10/what-price-privacy-poor-psni-procedures-culminate-in-750k-fine). Asked & Answered
  opens every Excel, Word, PDF or CSV file in the officer's browser first. A hidden sheet, a pivot table's source rows,
  a tracked change or words still under a black box stop it, and one press sends the visible cells as a plain CSV
  instead. It reports what it found; it never calls a file safe.
- **What's new goes to the right team.** **Ask the teams** makes a Jira sub-task for each new part, routed to the team
  whose work it names and due five working days before the legal date. A wholly new request goes the same way. A Jira
  workflow check keeps the request from being resolved while a part is still with a team.
- **The next request stopped before it's sent.** Subjects asked three times get published to a Confluence disclosure
  log in one press. On the portal, people see published answers as they type, question by question. Other councils'
  published answers show beside each request and, through Teamwork Graph, in Rovo search.
- **Proof on two real councils.** Barnet's 9,049 requests stand as a 3D city: tower height is how often a subject was
  asked, and two greens show what the app suggested and the share a judged sample found right. **Play the years**
  grows it month by month, and **Try to stump Barnet** searches the real log for any question. A pre-registered test
  found 36% (29% to 42%) of Barnet's requests had been answered before, while its on-time rate fell from 95.9% in
  2022 to 91.6% in 2025 as requests rose by almost half. In 2025 that was about 4,550 officer hours, about £114,000, spent re-answering
  questions, at published time and pay rates (an estimate; its sources are in docs/proof/SAVINGS.md).

Also in the box: legal deadlines in working days for five laws, with every rule cited; the share answered on time,
rated with the ICO's bands; a Records Officer Rovo agent whose tools are also an MCP server; and any council's own
CSV log mapped in the browser.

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

We tested against an in-memory Jira, Service Management and Confluence (over 200 tests), and the same fake runs the real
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
- A second council. Camden publishes 6,266 responses; the 4,347 from March 2024 on, replayed the same pre-registered
  way, gave about 20% (16% to 26%).
  Lower than Barnet, and reported as measured.
- Measured, then made stricter. The judged pairs showed most wrong matches shared a single title word, so a strong
  match now needs two, and one common word like "Housing" on its own is only Related. On fresh samples nobody tuned
  on, 62% of Barnet's and 57% of Camden's strong matches were right, up from 51% and 37%, at the cost of about 1
  useful match in 10 shown as Related instead. An AI model judged the samples; every pair is published. Two people then judged 100 of them blind and called 88% and 87% useful where the AI model called 59%, and Claude in the app agreed with the AI model on 86% of the pairs it could judge. We quote the strictest figures.
- Proof of release. Every reply carries a fingerprint of what was released, chained into an append-only release log.
  The disclosure page shows each kept sentence with its salt and only a hash for each removed personal detail, so
  anyone can rebuild the fingerprint in their browser and see the page is word for word what was sent.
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
   earlier answer covers. Press **Draft answer from FOI-…**, then **Use the demo’s file**: a hidden sheet stops it.
   Press **Send only the visible cells, as CSV**, then **Send to requester**: the privacy check removes a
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

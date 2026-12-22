# Devpost submission text

Copy each section into the matching Devpost field. "About the project" is everything from **Inspiration** to
**What's next**. Its graphs load from this repository's main branch, so push the pictures first.

- **Project name:** Asked & Answered
- **Tagline:** Councils answer the same FOI questions again and again. Asked & Answered finds the earlier answer the moment a request lands and drafts the reply.
- **Thumbnail:** `docs/img/devpost/1-thumbnail.png`. All pictures are 3:2, the shape Devpost shows, and under 5 MB.
- **Gallery**, all in `docs/img/devpost`, in this order, with a caption for each:
  1. `1-thumbnail.png`: Asked before? Answered already.
  2. `2-how-it-works.png`: One request, five steps.
  3. `3-records-desk.png`: The desk shows which open requests can reuse an earlier answer.
  4. `4-part-by-part.png`: Claude ticks the parts that were answered before.
  5. `5-draft.png`: The reply is drafted, with a gap for each new fact.
  6. `6-file-check.png`: A spreadsheet with a hidden sheet is stopped.
  7. `7-proof.png`: The answer and its fingerprint, which anyone can check.
  8. `8-public-search.png`: The portal finds the published answer from everyday words.
  9. `9-real-city.png`: Barnet's 9,049 real requests as a city.
  10. `10-rovo-agent.png`: The Records Officer, a Rovo agent.
  11. `11-teamwork-graph.png`: Other councils' answers in Rovo search.
  12. `12-mcp.png`: The same tools in Claude Code, over MCP.
- **Category:** Apps for Specialized Industries
- **Bonus prizes:** Best Rovo Agent (rovo:agent with three rovo:skill modules and twelve actions); Best app with
  Atlassian MCP (rovo:mcp server with the same twelve tools, combined with SKILL.md files); Best Teamwork Graph
  Integration (a graph:connector that makes other councils' published answers findable in Rovo Search and Rovo Chat)
- **Video:** https://youtu.be/lR1rg25mGbc
- **Installation link:** https://developer.atlassian.com/console/install/a6042d97-4407-4bbe-9670-d4ad8e6abf1e?signature=AYABeBq8jL1eh33wXbo1mfjZCWkAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB0UyTkIzON32efzm5wIzabAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDB44W%2B3PFwvh8hoSdwIBEIA7GApsNhSKTv6r%2FUBoQ42hEORmH61xfMKUmxCbIwbbYFf3ulqSPbU3JgE%2F2Fv%2FnxHM7OmhsO9LwL8n%2BAIAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEv8x6fojW4VF%2B3srx8D3P0AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM54q0mFaGYujjrUD4AgEQgDtYdu5sglNxOtTHJfr%2F7X%2BoyjEgWtQPEcHbJeUZmuewMLgKC0EyF0RU6uxrQZ2DXzgg0YPT6QOR9kQHRQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAZp8Aqr4MNqiV0DI5%2FP0BKkAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwKBOjlW9a3yfMjdXACARCAO0R9KWcpTiwUAm2zyMgBMFBz8u30v85s%2F1ShH3ig%2BNMPPb%2FhfaEku3oFGgLu3opI6QosnXo%2FA7Jpubn3AgAAAAAMAAAQAAAAAAAAAAAAAAAAACA20%2BQIW%2Fq%2BM7IFvhRNben%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI4zDcC58KXuf1l0GnGZ6UC53VmitBLwgVaJBt5qFPfoImUgtWadWo51k%2BbJipMW%2BTZLFYCFpfIzRd3XYZ58swFHq8%3D&product=confluence&product=jira
- **Code:** https://github.com/te-tee/asked-and-answered
- **Try it without a site:** https://te-tee.github.io/asked-and-answered/

## Inspiration

In the UK, anyone can ask their council for information. The council must answer, and the law gives it 20 working days.

UK councils get an estimated [half a million requests a year](https://www.mysociety.org/2019/04/30/understanding-foi-in-local-government/). Each one takes about five hours of work. But people keep asking **the same questions**: potholes, parking fines, cyber attacks.

The old answer is there. Nobody remembers it. So an officer starts again, from zero.

We read the real public log of Barnet, a London council. Requests went up by almost half in three years, and more of them were answered late. **About 1 in 3 had been answered before.** We wanted to give that time back.

![Two charts for Barnet, 2022 to 2025. Requests answered rose from 1,615 to 2,395. Answered on time fell from 95.9% to 91.6%.](https://raw.githubusercontent.com/te-tee/asked-and-answered/main/docs/img/devpost/graph-problem.png)

## What it does

**Asked & Answered finds the old answer the moment a new request arrives in Jira, and drafts the reply from it.**

![Five steps in a loop: spot, draft, ask the teams, check and send, publish. The next request is answered before it's sent.](https://raw.githubusercontent.com/te-tee/asked-and-answered/main/docs/img/devpost/graph-steps.png)

### Step 1: Spot

- A request arrives. The app compares it with every earlier answer.
- It sets the legal deadline too.
- Claude splits the request into parts and ticks the ones already answered. For example: "3 of 6 parts answered before, 3 new".

### Step 2: Draft

- One press writes the reply from the old answer.
- Each new part gets a gap. **The letter can't be sent until the gaps are filled.**

### Step 3: Ask the teams

- One press sends only the new parts to the right teams, as Jira sub-tasks.
- They are due five working days before the legal deadline.

### Step 4: Check and send

- **Files:** in 2023, a hidden sheet in one reply [exposed 9,483 police officers and staff](https://ico.org.uk/about-the-ico/media-centre/news-and-blogs/2024/10/what-price-privacy-poor-psni-procedures-culminate-in-750k-fine) in Northern Ireland. So the app opens every file first. If something is hidden, it won't send it.
- **Names:** it finds other people's names, phone numbers and emails, and one press takes them out.
- **The officer sends.** The app never sends a reply by itself.

### Step 5: Publish

- One press puts the answer on a public Confluence page.
- The next person types their question and sees the answer **before they send a request**.
- They can use everyday words. "Drivers got tickets" finds "parking fines".

### An example

In our demo council, twelve journalists ask about cyber attacks in the same week. The council does the work once, and one press answers all twelve.

![Timeline over 20 working days. Day 0: the app finds the earlier answer and the officer presses Draft. Until day 15 the teams fill in the 3 new parts. Then the officer sends all 12 replies before the legal deadline on day 20.](https://raw.githubusercontent.com/te-tee/asked-and-answered/main/docs/img/devpost/graph-one-request.png)

### Proof that nobody changed the answer

Every sentence gets its own fingerprint, called a hash. The hashes fold into one. The letter and the public page carry the same one, so anyone can check it in their own browser. Change one number, and it doesn't match.

![Three sentences each get a hash, and they fold into one fingerprint that matches. When 14 is changed to 15, the fingerprint is different and doesn't match.](https://raw.githubusercontent.com/te-tee/asked-and-answered/main/docs/img/devpost/graph-fingerprint.png)

### The whole log as a city

The **Repeat map** draws Barnet's 9,049 real requests as a 3D city. Each tower is a subject people keep asking about. Any council can load its own log.

![Barnet's 9,049 real requests as a 3D city, with one tower for each subject people keep asking about.](https://raw.githubusercontent.com/te-tee/asked-and-answered/main/docs/img/devpost/9-real-city.png)

### Ask Rovo, or use it outside Jira

- **Records Officer** is a Rovo agent. Ask "What's due this week, and what's been asked before?" It can draft a reply, but it saves nothing until you say yes.
- **Teamwork Graph:** other councils' published answers show up in Rovo search.
- **MCP:** the agent's 12 tools also work in outside AI tools. We use them from Claude Code.

## Does it work?

We tested it on the real logs of two councils. We wrote the method down **before** we ran the test.

![Share of requests that had been answered before. Barnet 36%, likely 29% to 42%. Camden 20%, likely 16% to 26%. Matching identical titles alone finds 10% in Barnet.](https://raw.githubusercontent.com/te-tee/asked-and-answered/main/docs/img/devpost/graph-measured.png)

What do repeats cost Barnet in a year?

$$2395 \text{ requests} \times 0.355 \text{ repeats} \times 5.35 \text{ hours} \approx 4550 \text{ hours}$$

If reuse saves half of that time, Barnet gets back about **2,270 hours, or £57,000, every year**.

![Officer hours a year in Barnet. Spent on repeats: 4,550. Back if reuse saves a quarter: 1,140. Half: 2,270. Three quarters: 3,410.](https://raw.githubusercontent.com/te-tee/asked-and-answered/main/docs/img/devpost/graph-hours.png)

We want to be honest about these numbers:

- The hours and pounds are an **estimate**. No council uses the app yet.
- When the app is confident, its match is right about **6 times in 10**, by our strictest judge, an AI model. Two people judged 100 pairs without seeing the scores, and called 88% and 87% of them useful.
- That's why the app only suggests. **The officer decides.**

Every number has its data and its script in [docs/proof](https://github.com/te-tee/asked-and-answered/tree/main/docs/proof).

## How we built it

![Architecture. Jira, the help portal, the Rovo agent and the MCP server all use one Forge app. It works with Claude through Forge LLMs, Jira, Confluence and Teamwork Graph, all inside Atlassian.](https://raw.githubusercontent.com/te-tee/asked-and-answered/main/docs/img/devpost/graph-architecture.png)

- **Forge and React.** One backend serves the Jira screens, the help portal, the Rovo agent and the MCP server.
- **Matching uses clear rules, not AI.** It compares the words, the subject and the years, and shows why two requests match. A strong match needs at least two shared words in the title.
- **Claude gives a second opinion.** It runs through Forge LLMs, inside Atlassian. It ticks the parts, looks for names, and rewrites letters in plain English. If a rewrite changes a fact, the app throws it away.
- **Deadlines follow the law.** Five laws are built in, for the UK, Scotland, the US and Germany. Each rule shows its source.
- **Your data stays.** The app makes no calls outside Atlassian. Files are opened in the officer's own browser.
- **296 automatic tests.** Many of them run the real backend against a small copy of Jira.

How it uses the Atlassian platform:

- **Rovo agent:** the Records Officer, with 3 skills and 12 actions. 9 only read. 3 save something, and only after a yes.
- **MCP:** a `rovo:mcp` server with the same 12 tools. Emails, phone numbers and similar details it can detect are taken out of answers first.
- **Teamwork Graph:** a `graph:connector` for other councils' published answers.
- **Jira Service Management:** the records desk, a panel on each request, the portal search, and a trigger on every new request.
- **Confluence:** the public disclosure log, one page for each answer.

We built it during the submission period, in a new repository.

## Challenges we ran into

- **"Same question" is hard.** "Cyber attacks 2021 to 2025" is not the same as "cyber attacks 2020 to 2024". So the app compares the years separately and marks what's missing.
- **Our first repeat counter was too generous.** One subject swallowed 6,610 of 10,744 requests. We reported that measure as failed, fixed the rule, and kept the case as a test.
- **Legal days are tricky.** Bank holidays, pauses and extensions work differently in each law.
- **Names must not leak.** The agent never sees who asked, and the public page never shows it.

## Accomplishments that we're proud of

- One press answers twelve people.
- The app stops a file with a hidden sheet, and says exactly what it found.
- Anyone can check that a published answer is word for word what was sent, without trusting us.
- We published every result as we measured it, including the weaker ones.
- Judges can press **Run the check** and see ten parts of the app work on their own site, in about a minute.

## What we learned

- **Real data finds what demo data hides.** Barnet's log broke our first way of counting repeats. Our demo data never showed the problem.
- **Simple and explainable beats clever.** An officer has to defend each decision, so the app shows its reasons.
- **AI is best as a helper.** It's good at reading a request. It should not decide or send.

## What's next

- Try it with a real records team, and measure the time it saves.
- Test it on more councils' logs.
- Add more laws: Ireland, Australia, Canada and US states.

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

# Demo video script

About 3 minutes 50 seconds. Devpost allows up to 5 minutes; staying under 4 keeps it tight. Upload it to YouTube as
public and put the link in the submission.

## Before you record

- Use the demo site with the app installed (README, Deploy). In **Jira settings > Apps > Asked & Answered**, press
  **Load the demo again** on the day you record, so the dates are fresh and nothing has been sent yet.
- Open these tabs in order, signed in as the site admin:
  1. A title card or the README's first screenshot (for the hook).
  2. Records desk of the Wrenmouth Information Requests project.
  3. "All consultant contracts signed in 2025" (the loader links it).
  4. "Cyber attacks on the council 2021-2025" (the loader links it).
  5. The project's portal, Information request form, in a private window (a customer's view).
  6. Rovo chat with the Records Officer agent open.
  7. The Confluence space "Wrenmouth FOI Disclosure Log".
- Browser zoom 110–125% so text reads on a phone. Hide bookmarks and other tabs.
- Rehearse once with the [sandbox](https://te-tee.github.io/asked-and-answered/) if the site is slow.
- If the real-data test has been run, its result shows on the Replay tab; use the line in scene 7 that fits.
  Don't say a percentage that hasn't been measured on real data.

## Scenes

### 1. Hook (0:00–0:20)

On screen: title card, then the Records desk.

> Last year the US government received a record 1.7 million FOIA requests, up 13.7%. UK bodies got 94,526 FOI
> requests in 2025, up 14%. Many of them have been asked and answered before, and nobody notices until someone
> remembers. This is Asked & Answered, a records desk for Jira Service Management.

Sources to show as small text: DOJ Office of Information Policy, FY2025 annual FOIA reports; GOV.UK FOI statistics
annual 2025.

### 2. The desk (0:20–0:45)

On screen: Records desk. Point at the four counts, then the **Ready to answer from an earlier answer** list: each row
shows the request, the earlier answer that covers it and the legal deadline, with **Draft answer** on the right.

> Wrenmouth City Council is fictional, but its requests look real. Every open request has its legal deadline, worked
> out in working days with UK bank holidays. And the desk opens on what matters: six requests that repeat ones
> already answered, soonest deadline first, each with its draft one press away.

### 3. Asked and answered (0:45–1:20)

On screen: "All consultant contracts signed in 2025". Point at the **Asked before** label in the right-hand
Asked & Answered panel first, then the green "Asked and answered before" summary and the top match with its highlighted
words. Press **Draft answer from FOI-…** (the key the loader shows). Scroll the letter. Press **Send to requester**,
then **Send now**. The label on the right turns to **Answered**.

> This journalist wants every consultant contract signed in 2025. A colleague answered the same request in the spring.
> The label on every request says so before anyone opens anything. Asked & Answered shows the earlier answer, what was
> released and exactly which words matched. One press drafts the reply in the law's own terms, with the requester's
> review rights, and sends it as a portal reply. It suggests; the officer decides.

### 4. Twelve requests, one answer (1:20–1:55)

On screen: "Cyber attacks on the council 2021-2025". The round-robin note. Draft from the earlier answer; the 2025 gap
is marked. Type a line for 2025. Tick **Then send the same answer to the other 11 requests**. Send.

> Twelve journalists sent the same cyber attacks request in one week. Asked & Answered groups them. The earlier answer
> covers 2020 to 2024, so the draft marks 2025 as missing and won't send until it's filled. Fill it once, and the same
> answer goes to all twelve, each to its own requester.

### 5. Rule of three (1:55–2:20)

On screen: Desk, "Asked three times or more, nothing published": pothole compensation. Press **Publish to disclosure
log**, show the preview, publish. Switch to the Confluence tab and refresh to show the new page.

> Pothole compensation has now been asked three times with nothing published. Publish it once to the disclosure log in
> Confluence. The officer sees exactly what goes out, and who asked is never published.

### 6. Before they ask (2:20–2:45)

On screen: portal in the private window. Information request form. Type "parking fines 2025" in **Search our
published answers first**. The published answers appear; press **This answers my question**. Then press **I still want
to send a request**, clear the box and type "parking fines 2027" to show the warning.

> And on the portal, before a resident sends a request, they see what's already published. "Parking fines" finds the
> answer about PCNs, because the matcher knows they're the same thing. If it answers them, they don't send a request at
> all, and the desk counts it. Ask about a year that isn't published yet, and it says so plainly.

### 7. Rovo and the replay (2:45–3:35)

On screen: Rovo chat, Records Officer. Ask "What's due this week, and what's been asked before?" Let it answer. Then
the Records desk's **Replay** tab.

> The Records Officer is a Rovo agent. It reads the desk in one call: what's due, what was asked before, what to publish
> next. It drafts, but it never sends or publishes, and it never sees who asked. The same tools are an MCP server.
>
> The replay runs every request on the day it arrived, with only the answers known that day. And any council can try
> it on its own log: export it as a CSV, and it runs right here in the page. Nothing is uploaded.

On screen for that line: the replay's headline and monthly chart, then scroll to **Try it on your own log** and press
**Choose a CSV file** (or, on a demo site, **Use the sample log** and **Replay 82 requests**).

Then one of these, whichever is true when you record:

- If docs/proof/RESULTS.md exists: "On Barnet Council's real request log, [say the measured result from RESULTS.md, as
  written there]."
- If not: "We pre-registered a test on a real council's published request log before running it; the method is in the
  repo."

### 8. Close (3:35–3:50)

On screen: the desk, then the README's architecture diagram.

> Asked & Answered runs on Atlassian: Forge functions, Jira and Confluence storage, no data leaves the site. Every
> answer you release stops the next identical request.

Say "Runs on Atlassian" only if `forge eligibility` passed (Submission checklist, step 5).

## If something goes wrong while recording

- A step on the site is slow: cut it in editing, or record that scene in the sandbox.
- Rovo answers differently: that's expected; keep any answer that lists due requests and earlier answers. If it fails,
  show the same questions on the sandbox's Rovo page and say it's the agent's actions running.
- Start over: Settings, **Load the demo again** replaces only what the loader made.

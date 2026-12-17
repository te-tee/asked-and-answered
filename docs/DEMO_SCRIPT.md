# Demo video script

About 3 minutes 55 seconds. Devpost allows up to 5 minutes; staying under 4 keeps it tight. Upload it to YouTube as
public and put the link in the submission.

## Before you record

- Use the demo site with the app installed (README, Deploy). In **Jira settings > Apps > Asked & Answered**, press
  **Load the demo again** on the day you record, so the dates are fresh and nothing has been sent yet.
- Open these tabs in order, signed in as the site admin:
  1. The cover image, `docs/img/cover.png` (for the first two seconds).
  2. Records desk of the Wrenmouth Information Requests project, on the **Repeat map** tab.
  3. "All consultant contracts signed in 2025" (the loader links it).
  4. "Cyber attacks on the council 2021-2025" (the loader links it).
  5. The project's portal, Information request form, in a private window (a customer's view).
  6. Rovo chat with the Records Officer agent open.
  7. The Confluence space "Wrenmouth FOI Disclosure Log".
- Browser zoom 110–125% so text reads on a phone. Hide bookmarks and other tabs.
- Rehearse once with the [sandbox](https://te-tee.github.io/asked-and-answered/) if the site is slow.
- If the real-data test has been run, use its result in scene 9. Don't say a percentage that hasn't been measured on
  real data.
- Scene 3 sends one request and scene 4 answers the round-robin, so by scene 5 **Draft all** shows a smaller number.
  That's expected. To retake a scene, press **Load the demo again**.
- Check the AI check box shows on the site before recording. If Forge LLMs aren't on for the site, record scene 3 in
  the sandbox and say the AI result there is simulated.

## Scenes

The video opens on the strongest picture, the repeat map, and every scene after it shows one press that saves the
officer work. Speak over what's on screen; let each result land for a beat before moving on.

### 1. Hook (0:00–0:20)

On screen: the cover image (`docs/img/cover.png`) for two seconds, then the Records desk's **Repeat map** tab. Press
**Replay the year** as you start speaking, so the arcs draw while you talk.

> Last year the US government received a record 1.7 million FOIA requests, up 13.7%. UK bodies got 94,526 FOI
> requests in 2025, up 14%. And a lot of them had already been answered. This is Asked & Answered, a records desk for
> Jira Service Management.

Sources to show as small text: DOJ Office of Information Policy, FY2025 annual FOIA reports; GOV.UK FOI statistics
annual 2025.

### 2. The repeat map (0:20–0:45)

On screen: the finished map. Point at **31 of 82**, then press the "Spending on external consultants" lane to show its
chain. Hover one dot for its tooltip.

> Every arc is a request that was already answered the day it arrived, drawn back to the answer it could have reused.
> Thirty-one of this council's 82 requests. That's about 166 hours of officer time on questions already answered.
> Wrenmouth is fictional, but its requests look like the real thing.

### 3. Asked before, checked by AI (0:45–1:35)

On screen: "All consultant contracts signed in 2025". Point at the **Asked before** label on the right, then the green
summary, then the **AI check** box ("5 of 5 covered"). Press **Draft answer from FOI-…**, press **Rewrite in plain
English**, then **Send to requester**. The privacy check opens with the staff member's name, phone and email crossed
out. Press **Remove 3 and continue**, then **Send now**.

> A journalist wants every consultant contract signed in 2025. A colleague answered the same request in March. The
> label says so before anyone opens it. Claude, running on Atlassian through Forge LLMs, reads both requests and ticks
> what the earlier answer covers: all five things asked. One press drafts the reply in the law's own terms. One more
> rewrites it in plain English, and the rewrite is thrown away if a single date or number changes.
>
> Before it goes, a privacy check. The old answer named a member of staff, with her phone and email. They're removed,
> with a note saying what was taken out. It suggests; the officer decides.

### 4. Twelve requests, one answer (1:35–2:00)

On screen: "Cyber attacks on the council 2021-2025". The round-robin note. Draft from the earlier answer; the 2025 gap
is marked. Type a line for 2025. Tick **Then send the same answer to the other 11 requests**. Send.

> Twelve journalists sent the same request in one week. They're grouped. The earlier answer covers 2020 to 2024, so the
> draft marks 2025 and won't send until it's filled. Fill it once, and the answer goes to all twelve, each to its own
> requester.

### 5. Draft all (2:00–2:20)

On screen: Records desk, **Open requests**. Press **Draft all** (it shows how many are still undrafted).
Point at the list, then press **Save**. The rows show **Draft saved**.

> And the rest of the pile: every request an earlier answer covers. One press drafts them all, checks each for personal details,
> and saves them as internal notes. The requesters see nothing until the officer sends each one.

### 6. Deadlines (2:20–2:45)

On screen: the **Deadlines** tab. Point at the gauge (91.1%, Adequate), then **This week**, then the strip and the
**After the holidays** card.

> On time, rated with the ICO's own bands. Ninety-one percent: Adequate. Two requests this week decide it; if they go
> late, the council drops to Unsatisfactory. And the round-robin of twelve lands straight after Christmas, already
> answerable from one earlier answer.

### 7. Before they ask (2:45–3:05)

On screen: portal in the private window, Information request form. Type "parking fines 2025" in **Search our
published answers first**, press **This answers my question**. Then type "parking fines 2027".

> On the portal, residents see what's already published while they type. "Parking fines" finds the answer about PCNs,
> because the matcher knows they're the same thing. If it answers them, no request is sent. Ask about a year that isn't
> out yet, and it says so.

### 8. Rovo (3:05–3:40)

On screen: Rovo chat, Records Officer. Ask "Are we on track with our deadlines?" Let it answer. Then ask "Draft
everything that's ready from earlier answers", and answer yes when it asks to save them.

> The Records Officer is a Rovo agent with eleven actions and three skills. It knows the deadlines, drafts the ready
> pile, privacy-checks every letter, and saves nothing until you say yes. It never sends or publishes, and it never
> sees who asked. The same tools are an MCP server.

### 9. Close (3:40–3:55)

On screen: the desk's **Replay** tab headline, then **Try it on your own log**, then back to the repeat map.

> Any council can replay its own request log right here, without uploading anything. Asked & Answered runs on
> Atlassian: Forge, Jira, Confluence and Claude on Atlassian's own platform. Every answer you release stops the next
> identical request.

If docs/proof/RESULTS.md exists, swap the first line for the measured result as written there. Say "runs on Atlassian"
only if `forge eligibility` passed (Submission checklist, step 5).

## If something goes wrong while recording

- A step on the site is slow: cut it in editing, or record that scene in the sandbox.
- Rovo answers differently: that's expected; keep any answer that lists due requests and earlier answers. If it fails,
  show the same questions on the sandbox's Rovo page and say it's the agent's actions running.
- Start over: Settings, **Load the demo again** replaces only what the loader made.

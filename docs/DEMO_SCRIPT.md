# Demo video script

About 3 minutes 55 seconds. Devpost allows up to 5 minutes; staying under 4 keeps it tight. Upload it to YouTube as
public and put the link in the submission.

## Before you record

- Use the demo site with the app installed (README, Deploy). In **Jira settings > Apps > Asked & Answered**, press
  **Load the demo again** on the day you record, so the dates are fresh and nothing has been sent yet.
- Open these tabs in order, signed in as the site admin:
  1. The cover image, `docs/img/cover.png` (for the first two seconds).
  2. Records desk of the Wrenmouth Information Requests project, on the **Open requests** tab.
  3. "All consultant contracts signed in 2025" (the loader links it).
  4. "Cyber attacks on the council 2021-2025" (the loader links it).
  5. The project's portal, Information request form, in a private window (a customer's view). Sign in there as a
     customer account, not the admin.
  6. Rovo chat with the Records Officer agent open.
  7. The Confluence space "Wrenmouth FOI Disclosure Log".
- Browser zoom 110–125% so text reads on a phone. Hide bookmarks and other tabs.
- Rehearse once with the [sandbox](https://te-tee.github.io/asked-and-answered/) if the site is slow.
- If the real-data test has been run, use its result in scene 6. Don't say a percentage that hasn't been measured on
  real data.
- Scene 2 adds a request, scene 3 sends one and scene 4 answers the round-robin, so by scene 5 **Draft all** shows a
  different number. That's expected. To retake a scene, press **Load the demo again**.
- Check the AI check box shows on the site before recording. If Forge LLMs aren't on for the site, record scene 3 in
  the sandbox and say the AI result there is simulated.

## Scenes

The video opens on the point: most open requests have been answered before. Then one request arrives live and the app
recognises it, and every scene after that shows one press that saves the officer work. Speak over what's on screen; let
each result land for a beat before moving on.

### 1. Hook (0:00–0:20)

On screen: the cover image (`docs/img/cover.png`) for two seconds, then the Records desk, **Open requests**. Point at
**17 of 22**.

> Last year the US government received a record 1.7 million FOIA requests, up 13.7%. UK bodies got 94,526 FOI
> requests in 2025, up 14%. And a lot of them had already been answered. This is Asked & Answered, a records desk for
> Jira Service Management. Seventeen of this council's 22 open requests can be answered from an answer it already gave.

Sources to show as small text: DOJ Office of Information Policy, FY2025 annual FOIA reports; GOV.UK FOI statistics
annual 2025.

### 2. A request arrives (0:20–0:55)

On screen: the portal in the private window, Information request form. Type "pothole compensation" in **Search our
published answers first**: nothing is published. Fill the form's own fields: summary "Pothole compensation paid in
2025", description "How many pothole compensation claims did the council pay in 2025, and how much was paid out in
total?". Send it. Switch to the desk tab and reload: the count goes up and the new request is in **Ready to answer**,
marked **New today**. Open it: in Jira's own Labels it already says `answered-before`, and Activity has the app's
internal note naming the earlier answer and the due date. In the panel: **Answered before**, AI check "3 of 3 covered",
and the note "Asked 4 times and nothing published". Press **Publish … to the disclosure log**, check the preview and publish. Back in the private
window, type "pothole compensation 2025" again: the published answer now shows.

> A resident asks about pothole compensation. Nothing's published, so the request goes in. Seconds later it's on the
> desk, already labelled and matched to the answer given in May, with the due date set, before anyone opened it. The
> app points out this is the fourth time it's been asked.
> One press publishes that answer to the disclosure log, without anyone's name. And the next resident who asks finds it
> before they send anything.

### 3. Asked before, checked by AI (0:55–1:40)

On screen: "All consultant contracts signed in 2025". Point at the **Asked before** label on the right, then the green
summary and the **AI check** ticks ("5 of 5 covered"). Press **Draft answer from FOI-…**, press **Rewrite in plain
English**, then **Send to requester**. The privacy check opens with the staff member's name, phone and email crossed
out. Press **Remove 3 and continue**, then **Send now**.

> A journalist wants every consultant contract signed in 2025. A colleague answered the same request in March. The
> label says so before anyone opens it. Claude, running on Atlassian through Forge LLMs, ticks what the earlier answer
> covers: all five things asked. One press drafts the reply in the law's own terms. One more rewrites it in plain
> English, and the rewrite is thrown away if a single date or number changes.
>
> Before it goes, a privacy check. The old answer named a member of staff, with her phone and email. They're removed,
> with a note saying what was taken out. It suggests; the officer decides.

### 4. Twelve requests, one answer (1:40–2:05)

On screen: "Cyber attacks on the council 2021-2025". The round-robin note. Draft from the earlier answer; the 2025 gap
is marked. Type a line for 2025. Tick **Then send the same answer to the other 11 requests**. Send.

> Twelve journalists sent the same request in one week. They're grouped. The earlier answer covers 2020 to 2024, so the
> draft marks 2025 and won't send until it's filled. Fill it once, and the answer goes to all twelve, each to its own
> requester.

### 5. Draft all (2:05–2:25)

On screen: Records desk, **Open requests**. Press **Draft all** (it shows how many are still undrafted).
Point at the list, then press **Save**. The rows show **Draft saved**.

> And the rest of the pile: every request an earlier answer covers. One press drafts them all, checks each for personal
> details, and saves them as internal notes. The requesters see nothing until the officer sends each one.

### 6. The repeat map, and your own log (2:25–2:55)

On screen: the **Repeat map** tab. Press **Replay it** as you start speaking, so the arcs draw while you talk. Point at
**31 of 82**. Then scroll down and press **Use a sample log**: a fictional council's three-year log maps the same way.

> Over the year, 31 of 82 requests had already been answered the day they arrived: about 166 hours of officer time.
> And any council can see its own. Drop in a CSV export of your FOI log and it's mapped right here, in the browser,
> without uploading anything.

### 7. Deadlines (2:55–3:15)

On screen: the **Deadlines** tab. Point at the gauge (91.1%, Adequate), then **This week**, then the strip and the
**After the holidays** card.

> On time, rated with the ICO's own bands. Ninety-one percent: Adequate. Two requests this week decide it; if they go
> late, the council drops to Unsatisfactory. And the round-robin of twelve lands straight after Christmas, already
> answerable from one earlier answer.

### 8. Rovo (3:15–3:45)

On screen: Rovo chat, Records Officer. Ask "Are we on track with our deadlines?" Let it answer. Then ask "Draft
everything that's ready from earlier answers", and answer yes when it asks to save them.

> The Records Officer is a Rovo agent with eleven actions and three skills. It knows the deadlines, drafts the ready
> pile, privacy-checks every letter, and saves nothing until you say yes. It never sends or publishes, and it never
> sees who asked. The same tools are an MCP server.

### 9. Close (3:45–3:55)

On screen: back to the Records desk, **Open requests**.

> Asked & Answered runs on Atlassian: Forge, Jira, Confluence and Claude on Atlassian's own platform. Every answer you
> release stops the next identical request.

If docs/proof/RESULTS.md exists, add its measured result to scene 6 as written there. Say "runs on Atlassian" only if
`forge eligibility` passed (Submission checklist, step 5).

## If something goes wrong while recording

- The portal request doesn't show on the desk: reload the desk. If the portal is awkward, use **Send a test request**
  in Jira settings > Apps > Asked & Answered instead; it files the same kind of request.
- A step on the site is slow: cut it in editing, or record that scene in the sandbox.
- Rovo answers differently: that's expected; keep any answer that lists due requests and earlier answers. If it fails,
  show the sandbox's Rovo page instead (it opens on "Are we on track?"; press "Draft everything that's ready") and say it's the agent's actions running.
- Start over: Settings, **Load the demo again** replaces only what the loader made.

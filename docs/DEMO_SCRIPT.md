# Demo video script

About 3 minutes 20 seconds. Devpost allows up to 5 minutes; a shorter video keeps judges watching to the end. Upload it to YouTube as
public and put the link in the submission.

## Before you record

- Use the demo site with the app installed (README, Deploy), deployed from `main` after pull requests #75 to #81 are
  merged. In **Jira settings > Apps > Asked & Answered**, press **Load the demo again** on the day you record, so the
  dates are fresh, nothing has been sent yet, and the project has its four teams (IT and digital, Finance, Highways
  and parking, Housing) for scene 4.
- Open these tabs in order, signed in as the site admin:
  1. Nothing: the video opens on `docs/video/intro.mp4` and closes on `docs/video/outro.mp4`, added in editing.
  2. Records desk of the Wrenmouth Information Requests project, on the **Repeat map** tab. It opens on the city.
  3. "All consultant contracts signed in 2025" (the loader links it).
  4. "Cyber attacks on the council 2021-2025" (the loader links it).
  5. The project's portal, Information request form, in a private window (a customer's view). Sign in there as a
     customer account, not the admin.
  6. Rovo chat with the Records Officer agent open.
  7. The Confluence space "Wrenmouth FOI Disclosure Log".
  8. Rovo search (the search box at the top of Jira), with the Teamwork Graph connector connected (JUDGES.md, Bonus
     parts) and the app's Settings saying "Search index: ready".
- Browser zoom 110–125% so text reads on a phone. Hide bookmarks and other tabs.
- Rehearse once with the [sandbox](https://te-tee.github.io/asked-and-answered/) if the site is slow.
- The real-data result (about a third, Barnet, `docs/proof/RESULTS.md`) is in scene 1. Say "about a third", not a
  sharper number.
- Many judges watch without sound. In YouTube Studio > Subtitles, upload `docs/video/transcript.txt` with
  **Auto-sync**: YouTube times the words to your voice. Say the lines as written so they line up.
- Use `docs/img/thumbnail.png` as the video's thumbnail.
- Scene 2 adds a request, scene 3 sends one and scene 4 answers the round-robin, so by scene 5 **Draft all** shows a
  different number. That's expected. To retake a scene, press **Load the demo again**.
- Check the AI check box shows on the site before recording. If Forge LLMs aren't on for the site, record scene 3 in
  the sandbox and say the AI result there is simulated.

## Scenes

Seven scenes plus the intro and outro clips, about 3 minutes 20 seconds. The video opens on the city: a real council's
log, the problem in one picture. Then one request arriving and being recognised, and a tower that leads straight into
the work, one press after another. Speak over what's on screen and let each result land for a beat. If a scene runs
long, cut the Rovo search at the end of scene 6 first.

### 0. Intro clip (0:00–0:12)

On screen: `docs/video/intro.mp4`, no voice. It shows a request asked again and again, then "About 1 in 3" from
Barnet's real log, then the name.

### 1. The problem, as a city (0:12–0:35)

On screen: the **Repeat map** tab, open on the city. Press **Barnet's real log**, let the towers rise for a second,
then press **Play the years**: the city grows month by month and the count rises to 5,047 of 9,049. Don't click the
tall grey **Housing** tower: its titles are too vague to match, which is why it's grey.

> If you answer freedom of information requests for a council, a university or a police force, the law gives you
> twenty working days, and the pile grows every year: 94,526 requests to UK bodies in 2025, up 14%. This is one London
> council's real log. Every tower is a subject people asked again, and the green floors are requests the app matched
> to an earlier answer. In a judged sample, about a third had been answered before. Asked & Answered spots it,
> question by question, the moment a request lands in Jira Service Management, drafts the reply, and leaves you only
> what's new.

Sources to show as small text: GOV.UK FOI statistics annual 2025; London Borough of Barnet FOI log, replayed. "Barnet,
9,049 requests: 36% (29% to 42%). Camden, 4,347 requests: 20% (16% to 26%). Both pre-registered."

### 2. A request arrives (0:35–1:00)

On screen: the portal in the private window, Information request form. Type "pothole compensation" in **Search our
published answers first**: nothing is published. Fill the form's own fields: summary "Pothole compensation paid in
2025", description "How many pothole compensation claims did the council pay in 2025, and how much was paid out in
total?". Send it. Switch to the desk tab and reload: the new request is in **Ready to answer**, marked **New today**.
Open it: Jira's own Labels say `answered-before`, and Activity has the app's internal note naming the earlier answer
and the due date. In the panel: **Answered before** and the note "Asked 4 times and nothing published". Press
**Publish … to the disclosure log**, check the preview and publish. Back in the private window, search again: the
published answer now shows.

> A resident asks about pothole compensation. Seconds later it's on the desk, already labelled, matched to the answer
> given in May, and given its due date, before anyone opened it. It's the fourth time this was asked. One press
> publishes the answer, without anyone's name, and the next resident finds it before they send anything.

### 3. Checked by AI, cleaned before it goes (1:00–1:40)

On screen: "All consultant contracts signed in 2025". Point at **Asked before** and the **AI check** ticks ("All 5
parts answered before"). Under **Earlier answers**, press **Confirm** on the match. Press **Draft answer from FOI-…**,
then **Rewrite in plain English**, then **Send to requester**. The privacy check opens with the staff member's name,
phone and email crossed out. Press **Remove 3 and continue**, then **Send now**.

> A journalist wants every consultant contract signed in 2025. A colleague answered the same thing in March. Claude,
> running on Atlassian through Forge LLMs, ticks what the earlier answer covers: all five parts asked, and the officer
> confirms the match. One press drafts the reply, one more makes it plain English, and the rewrite is thrown away if a single number changes.
> Before it goes, the privacy check removes a staff member's name, phone and email. The app suggests; the officer
> decides.

### 4. From a tower to the twelve requests (1:40–2:20)

On screen: the **Repeat map** tab again, **Demo council**. Click the tallest tower's label, **Cyber attacks**: the
camera flies to it and the panel says 12 of 16 matched. Press **Answer FOI-…**: the request opens. Point at the AI check: "2 of 4 parts answered before · 2 new".
Press **Ask the teams for the 2 new parts**: two sub-tasks appear, one for IT and digital and one for Finance, each
with its date. Scroll to **How other councils answered** and hold for a beat on Ashmere (released in part) and Fenmoor
(refused, s.31). Press **Draft answer from FOI-…**: the letter has a gap for each new part and **Send** is greyed out.
Type a line in each gap. Tick **Then send the same answer to the other 11 requests**. Send: the notice says the
request stays open while the parts are with the teams.

> Back on our own council, the tallest tower is cyber attacks. Twelve journalists sent the same request in one week.
> Two of its four parts were answered before; two are new. One
> press sends each new part to the team that holds it, IT and Finance, due a week before the legal deadline. Next
> door, Ashmere released part of it and Fenmoor refused it, so the officer can see how others decided. The draft
> answers the old parts and won't send until the new ones are filled. Fill them once, and all twelve get their answer.

### 5. Draft all (2:20–2:35)

On screen: Records desk, **Open requests**. Press **Draft all**, point at the list, press **Save**. The rows show
**Draft saved**.

> The rest of the pile: one press drafts them all, privacy-checks each one and saves them as internal notes. Nothing
> reaches a requester until the officer sends it.

### 5b. Proof of release (optional, about 15 seconds)

On screen: "All consultant contracts signed in 2025", sent and then published. In the panel, under **On the disclosure
log**, the **Proof of release** block shows the fingerprint and its tree. Open the page, scroll to **Proof of release**,
copy the receipt, paste it at the check page (**check it independently** in the panel) and press **Check**:
**Matches**, with the same tree.

> Every reply carries a fingerprint of what was released. The published page rebuilds the same fingerprint from its own
> words, with personal details removed in plain sight, so anyone can check nothing else was changed.

### 6. Rovo, Teamwork Graph and MCP (2:35–3:05)

On screen: Rovo chat, Records Officer. Ask "Are we on track with our deadlines?" Let it answer. Then ask "Draft
everything that's ready from earlier answers", and answer yes when it asks to save them. Then, in Rovo search at the
top of Jira, type "pothole compensation": Ashmere's answer comes up under **Published FOI answers**. Optional, about
5 seconds: cut to Claude Code answering "What's due this week in FOI?" with `asked-answered - desk-summary (MCP)` on
screen, as you say "The same twelve tools are an MCP server".

> The Records Officer is a Rovo agent. It rates the deadlines on the regulator's own bands, names the two requests that
> decide this week, drafts the ready pile and saves nothing until you say yes. It never sees who asked. The same twelve
> tools are an MCP server. And other councils' published answers are in Teamwork Graph, so anyone on the site can ask
> Rovo how another council answered.

### 7. Close (3:05–3:20)

On screen: the Records desk as you speak, then `docs/video/outro.mp4` (7 seconds, no voice).

> Asked & Answered runs on Atlassian: Forge, Jira Service Management, Confluence, Rovo and Claude on Atlassian's own
> platform. Every answer you give stops the next identical request. Try it in the sandbox, no site needed: a guided
> tour starts by itself.

Say "runs on Atlassian" only if `forge eligibility` passed (Submission checklist, step 5).

## If something goes wrong while recording

- The portal request doesn't show on the desk: reload the desk. If the portal is awkward, use **Send a test request**
  in Jira settings > Apps > Asked & Answered instead; it files the same kind of request.
- A step on the site is slow: cut it in editing, or record that scene in the sandbox.
- Rovo answers differently: that's expected; keep any answer that lists due requests and earlier answers. If it fails,
  show the sandbox's Rovo page instead (it opens on "Are we on track?"; press "Draft everything that's ready") and say it's the agent's actions running.
- Rovo search doesn't show the councils' answers: check the app's Settings says "Search index: ready" and wait a few
  minutes, or leave the search out; the agent part of scene 6 stands on its own.
- **Ask the teams** says the project has no sub-task type: add one under the project's work types, or press **Load
  the demo again** on a fresh site. It always works in the sandbox.
- Start over: Settings, **Load the demo again** replaces only what the loader made.

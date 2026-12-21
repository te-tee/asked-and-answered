# Demo video script

**About 3 minutes 11 seconds.** The rules allow anything under 5 minutes, and judges don't have to watch past 5. Many
judges decide in the first 30 seconds, so by 0:30 they have heard the problem and what the app does about it.

**One story, told once:** the problem → Asked and Answered solves it, inside Jira → it's real, on two councils' logs →
one request worked end to end → the next person finds the answer before they ask. Every feature on screen is there
because the story needs it.

## The words, in order

These are the only words you say. Short sentences, a breath at each full stop. Read them aloud once with a timer
before recording.

| # | Time | Scene | You say |
| --- | --- | --- | --- |
| 1 | 0:00–0:21 | The problem | In the UK, anyone can send their council a freedom of information request: a question it must answer, by law, within twenty working days. Each answer takes an officer about five hours. Often, the same question was answered before. Nobody finds it, so the hours are spent again. |
| 2 | 0:21–0:35 | We solve it | Asked and Answered solves this, inside Jira. The moment a request lands, it finds the earlier answer, question by question. On our demo council, seventeen of twenty-two open requests can reuse one. |
| 3 | 0:35–1:01 | It's real | And it's real. This is the real log of Barnet, a London council. Every tower is a question asked again. In a test we wrote down before running it, thirty-six percent of Barnet's requests had been answered before. At Camden, twenty percent. We estimate that's four and a half thousand officer hours a year, at Barnet alone. |
| 4 | 1:01–1:41 | One request, end to end | Take cyber attacks: twelve journalists sent the same request in one week. Claude, running on Atlassian, reads it part by part. Two of the four parts were answered before. Two are new. One press sends just the new parts to the teams that hold them, due before the legal deadline. The draft answers the old parts and leaves a gap for each new one. It can't be sent until they're filled. Then one send answers all twelve. |
| 5 | 1:41–2:16 | Safe to send, and provable | Every part of this one was answered last March. One press drafts the reply. Before it goes, the privacy check finds a staff member's name, phone and email, and takes them out. The reply ends with a fingerprint of exactly what was released. Publish it, and the public page carries the same fingerprint. Anyone can check the page is what was sent. |
| 6 | 2:16–2:28 | The next person finds it first | Published answers reach the next person too. A resident starts typing parking fines 2025, and the answer appears before they send anything. |
| 7 | 2:28–2:54 | Rovo, Teamwork Graph and MCP | The Records Officer is a Rovo agent. Ask what's due this week, and it answers with the deadlines and what was asked before. It drafts, but saves nothing until you say yes. Other councils' published answers are in Teamwork Graph, so Rovo search finds them too. And the same twelve tools work from Claude Code, over MCP. |
| 8 | 2:54–3:04 | Close | Asked and Answered. Every answer you give is ready for the next person who asks. Try it in your browser: the link is below. |

Then the outro clip, 7 seconds, no voice.

About 380 spoken words: 2:37 at 145 words a minute, which leaves about 27 seconds across the scenes for clicks to land
in silence, plus the 7-second outro. Scenes 4 and 5 have the most clicks, so each of their lines is matched to its
click under **Scene by scene**, with the silent seconds it has left. If a scene runs long, cut in this order: the
Teamwork Graph sentence in scene 7, then the MCP sentence, then the Camden sentence in scene 3.

## Before you record

1. **Deploy.** Everything up to pull request #104 is on `main`. Run `forge deploy -e production`: it carries the fix
   from #103 that makes a sent reply show in the comments at once.
2. **Reset the demo,** on the day you record: Jira **Settings > Apps > Asked & Answered > Load the demo again**. Fresh
   dates, nothing sent, an empty release log, and the four teams for scene 4.
3. **Check the AI is on.** Open "Cyber attacks on the council 2021-2025". The **AI check** box must say "2 of 4 parts
   answered before · 2 new". If it doesn't, Forge LLMs aren't on for the site: record scene 4 in the
   [sandbox](https://te-tee.github.io/asked-and-answered/?notour=1#FOI-71) and keep the same words.
4. **Check Teamwork Graph.** The app's Settings should say "Search index: ready" (connect it first: JUDGES.md, Bonus
   parts). If not, drop that sentence.
5. **Open these tabs, in order,** signed in as the site admin, browser zoom 125%, bookmarks bar hidden:
   1. Records desk, **Open requests** tab.
   2. Records desk, **Repeat map** tab, **City** (it opens on the demo council).
   3. "Cyber attacks on the council 2021-2025".
   4. "All consultant contracts signed in 2025".
   5. The customer portal's **Information request** form, in a private window, signed in as a customer.
   6. Rovo chat with **Records Officer** open.
   7. Rovo search: the box at the top of Jira.
   8. A terminal with Claude Code connected to the app ([MCP.md](demo/MCP.md)), the question typed but not sent.
6. **Record at 1920×1080.** Voice live or separately, whichever is more relaxed. No music.

## Scene by scene

Start each line as its click happens. When a click takes longer than its line, cut the wait in the edit. When a line
is longer than its click, let the picture hold.

### 1. The problem (0:00–0:21)

**On screen:** `docs/video/intro.mp4` (12 seconds): one request arriving, the same one again twice, "About 1 in 3"
from Barnet's real log, then the name. Start speaking at 0:00, over it. Freeze the last frame, the name, until the
scene ends.

### 2. We solve it (0:21–0:35)

**On screen:** the name stays up for "Asked and Answered solves this, inside Jira." Cut to tab 1, **Open requests**,
on "On our demo council": the big "17 of 22" heads the page. Hold on it.

**On-screen text:** "Wrenmouth City Council: a fictional demo council".

### 3. It's real (0:35–1:01)

**On screen:** tab 2. Press **Barnet's real log** (top right of the map) on "And it's real". Let the towers rise, then
press **Play the years** on "In a test": the city grows from 2022 to 2026 while you give the two shares. Don't click a
tower.

**On-screen text,** lower third, one line at a time:
- On "thirty-six percent": "Barnet: 36% answered before · 9,049 requests · 95% interval 29% to 42%"
- On "At Camden": "Camden: 20% answered before · 4,347 requests · 16% to 26%"
- When the years finish playing, shown but not said: "Barnet: 1,615 requests (2022) → 2,395 (2025) · on time 95.9% →
  91.6%"
- On "four and a half thousand": "≈ 4,550 officer hours, ≈ £114,000 a year · estimate from published time and pay
  rates"

Small, all through the scene: "Barnet's and Camden's published FOI logs (Open Government Licence v3.0). Test written
down before it was run."

### 4. One request, end to end (1:01–1:41)

**On screen:** tab 2, still on the map.

| You say | You do | Seconds to say it |
| --- | --- | --- |
| Take cyber attacks: twelve journalists sent the same request in one week. | Press **Demo council** (top right of the map), click the label of the tallest tower, **Cyber attacks on the council 2020…**, then press **Answer FOI-…** in the panel. Cut the camera flight and the page load. The request opens on **Partly answered before**. | 5 |
| Claude, running on Atlassian, reads it part by part. Two of the four parts were answered before. Two are new. | Zoom on the **AI check**: two green ticks, two grey, "2 of 4 parts answered before · 2 new". | 8 |
| One press sends just the new parts to the teams that hold them, due before the legal deadline. | Press **Ask the teams for the 2 new parts**. Hold until both rows show: "Sub-task FOI-… · IT and digital" and "Sub-task FOI-… · Finance", each with its date. | 7.5 |
| The draft answers the old parts and leaves a gap for each new one. It can't be sent until they're filled. | Press **Draft answer from FOI-…**, then **Go to the gap**: the "[add the new information here before sending]" lines are highlighted. | 9 |
| Then one send answers all twelve. | Hold on the tick box **Then send the same answer to the other 11 requests in this round-robin**. Don't send. | 2.5 |

The lines take 32 seconds, which leaves 8 seconds of silence for the clicks. Spend most of it after "Two are new" and
on the gap.

### 5. Safe to send, and provable (1:41–2:16)

**On screen:** tab 4. Its verdict says **Answered before**, with "All 5 parts answered before".

| You say | You do | Seconds to say it |
| --- | --- | --- |
| Every part of this one was answered last March. One press drafts the reply. | Point at the verdict, then press **Draft answer from FOI-…**. | 6 |
| Before it goes, the privacy check finds a staff member's name, phone and email, and takes them out. | Press **Send to requester**. The privacy check lists "1 name, 1 phone number and 1 email address". Press **Remove 3 and continue**. | 7.5 |
| The reply ends with a fingerprint of exactly what was released. | Press **Send now**. Cut the reload. Scroll to the reply's last line, "Fingerprint of what we released: …", and zoom on it. | 4.5 |
| Publish it, and the public page carries the same fingerprint. | In the panel, press **Publish to disclosure log**, then **Publish**. | 4 |
| Anyone can check the page is what was sent. | Hold on **Proof of release: what the public can check**, with the fingerprint and its tree. | 4 |

The lines take 26 seconds, which leaves 9 seconds of silence. Spend it on the privacy list and the fingerprint.

Optional, +10 seconds: press **check it independently**, paste the receipt from the published page, press **Check**:
**Matches**.

### 6. The next person finds it first (2:16–2:28)

**On screen:** tab 5. In **Search our published answers first**, type "parking fines 2025" as you say it. Two published
answers appear, and the second says it doesn't cover 2025. Point at **This answers my question**. Don't press Send.

### 7. Rovo, Teamwork Graph and MCP (2:28–2:54)

**On screen,** two seconds or so on each:
1. Tab 6, Records Officer: ask "What's due this week, and what's been asked before?" and let it answer.
2. Tab 7: type "pothole compensation" in Rovo search. Ashmere's answer comes up under **Published FOI answers**.
3. Tab 8: send the question in Claude Code. The line `asked-answered - desk-summary (MCP)` appears with the answer.

### 8. Close (2:54–3:11)

**On screen:** the Records desk for the line, then `docs/video/outro.mp4` (7 seconds, no voice).

## Editing

1. `intro.mp4` first, `outro.mp4` last.
2. Cut every wait: page loads, Rovo thinking, the camera flying. Nobody should watch a spinner.
3. Zoom in (1.3× to 1.5×) on what you point at in scenes 4 and 5: the AI check, the sub-task rows, the gap, the privacy
   check, the fingerprint. Judges watch on laptops.
4. Add the on-screen text for scenes 2 and 3: white on a dark band at the bottom, one line at a time.
5. Captions: YouTube Studio > Subtitles, upload `docs/video/transcript.txt`, choose **Auto-sync**. Many judges watch
   muted.
6. Thumbnail `docs/img/thumbnail.png`. Title: "Asked & Answered: FOI requests answered from the answers you already
   gave". Upload as **Public** and put the link in Devpost.

## If something goes wrong

- **No AI check on the site:** record scene 4 in the sandbox (`?notour=1#FOI-71`). Same code, simulated AI, same words.
- **Ask the teams says there's no sub-task type:** press **Load the demo again**, or record scene 4 in the sandbox.
- **The reply doesn't show in the comments after Send now:** production isn't on #103 yet. Deploy, or reload the page
  and cut the reload.
- **The privacy check finds something different:** keep it if it removes the staff member's details.
- **Rovo answers differently:** keep any answer that lists due requests and earlier answers. If Rovo fails, record the
  sandbox's Rovo page (`?notour=1#rovo`) and press **What's due this week, and what's been asked before?**
- **Rovo search doesn't find the councils' answers:** drop that sentence.
- **Claude Code shows "1 failed":** ask again, or show `docs/img/live-mcp-desk.png` for those two seconds.
- **A take goes wrong after Send:** **Load the demo again** and redo that scene. It replaces only what the loader made.

## Every figure, and where it comes from

| Said or shown | Source |
| --- | --- |
| 20 working days | UK FOIA s.10(1); the app's clock cites it on every request |
| About five hours an answer | 5 hours 21 minutes, the average for public authorities outside central government: Powell et al., Ipsos MORI for the Ministry of Justice, 2012, as used in [SAVINGS.md](proof/SAVINGS.md) |
| Barnet 36% (29% to 42%), 9,049 requests | [RESULTS.md](proof/RESULTS.md), written down first in [PREREGISTRATION.md](proof/PREREGISTRATION.md) |
| Camden 20% (16% to 26%), 4,347 requests | [RESULTS-CAMDEN.md](proof/RESULTS-CAMDEN.md) |
| Barnet 1,615 (2022) → 2,395 (2025) requests; on time 95.9% → 91.6% | [ONTIME.md](proof/ONTIME.md). 2021's count starts in February, so it isn't used. |
| ≈ 4,550 officer hours, ≈ £114,000 a year | [SAVINGS.md](proof/SAVINGS.md): an estimate from 2025's volume, the measured share, 5 h 21 min a request and £25 an hour |
| 17 of 22; 12 journalists; 2 of 4 parts; 5 parts | The demo council after **Load the demo again** |
| Answered last March | The earlier consultancy answer closes 268 days before **Load the demo again**, so it falls in March for a demo loaded from 25 November to 24 December. Loaded later, say "last spring". |

# Demo video script

**4 minutes 22 seconds.** The limit is 5 minutes. The finished video: https://youtu.be/lR1rg25mGbc

**One story:** the same questions keep coming back → the app finds the earlier answer, inside Jira → it's a real problem,
on real data → one request worked from start to finish → the next one is safe to send → the next person finds the answer
themselves. A judge who stops at 0:38 knows the problem and what the app does. One who stops at 1:27
has seen it in Jira and seen the proof.

## The words, in order

These are the only words you say. Say each full stop. Read them aloud once with a timer before recording.

| # | Time | Scene | You say |
| --- | --- | --- | --- |
| 1 | 0:00–0:38 | The problem, then the answer | Every year, people in the UK send their councils almost half a million requests for information. Each one takes about five hours, against a legal deadline. That's two and a half million hours a year. And a lot of that work was already done. In one London council, about one request in three had been answered before. Yet the repeats took just as long. An officer starts again, from zero. Asked and Answered finds the old answer, the moment the question arrives, inside Jira. |
| 2 | 0:38–0:55 | The desk | This is a records team's desk, in Jira Service Management. Twenty-two requests are open. For seventeen of them, the team has already answered some or all of it. The app only suggests. The officer decides. |
| 3 | 0:55–1:27 | It's real | Does this really happen? This is the real log of Barnet, a London council. Nine thousand requests. Every tower is a subject people keep asking about. No known next of kin: sixty-nine times. We wrote our test down before we ran it. Thirty-six percent of Barnet's requests had been answered before. At Camden, twenty percent. For Barnet alone, we estimate four and a half thousand officer hours a year. |
| 4 | 1:27–2:05 | One request, start to finish | Here is one request, start to finish. Twelve journalists asked about cyber attacks in the same week. Claude, running on Atlassian, reads the request part by part. The earlier years were answered before. Twenty twenty-five is new. One press sends only the new parts to the teams that hold them, due before the legal deadline. Then the app drafts the reply. The old parts are filled in, and each new part has a gap. It can't be sent until the gaps are filled. And when it's ready, one send answers all twelve. |
| 5 | 2:05–2:51 | Safe to send | This one asks for consultant contracts, and every part was answered last March. One press drafts the reply. The spreadsheet from March goes with it. But reusing an answer is only safe if the file is safe too. In 2023, Northern Ireland's police answered a request with a spreadsheet, and a hidden sheet leaked the names of nine and a half thousand officers and staff. So the app opens every file first. A hidden sheet: thirty-six staff contacts. It won't send it. One press keeps only the visible cells. Then the privacy check takes a staff member's name, phone and email out of the letter, and the officer sends both. |
| 6 | 2:51–3:18 | Proof | And how do we prove nobody changed the answer later? Every sentence gets its own fingerprint, a hash, and they fold into one. It goes out with the letter. And when the answer is published, the page carries the same one. So anyone can check it, in their own browser. It matches, word for word. Change one number, and it doesn't. |
| 7 | 3:18–3:34 | The next person | Now the next person can find it. People don't use council words. They ask how many drivers got tickets. The app knows councils call that parking fines, and shows the published answer, before anyone sends a request. |
| 8 | 3:34–4:02 | Rovo, Teamwork Graph and MCP | The Records Officer is a Rovo agent. Ask what's due this week, and it lists the deadlines and what was asked before. It can draft a reply, but it saves nothing until you say yes. Answers published by other councils are in Teamwork Graph, so Rovo search finds them too. And the same twelve tools work outside Jira, here in Claude Code, over MCP. |
| 9 | 4:02–4:21 | Close | If reuse saves half the time on a repeat question, Barnet alone would get back about fifty-seven thousand pounds a year. Asked and Answered. Answer it once, and the next person finds it. |

**Filmed on 22 December 2026.** The final cut runs 4:22 with its own opening and end card, so it doesn't use
`intro.mp4` or `outro.mp4`. The table is what is said in it. The notes further down are from before filming: they number
the scenes without "Proof" and give the older opening.

**What each scene is for:** 1 is the problem and the promise. 2 shows the desk. 3 is impact. 4 is the technical work and the
design. 5 and 6 are trust. 7 is the new idea: the request that never gets sent. 8 is Rovo, Teamwork Graph and MCP, for the
bonus prizes. 9 is impact again.

**If you need to cut,** in this order: the Camden sentence in scene 3, then "One press keeps only the visible cells" in scene 5 (the click still shows it). Keep all
of scene 7.

## Before you record

1. **Get the new code on the site.** Scene 3 needs the new Barnet headline and labels, scene 5 the file check, and scene 6 the
   second look. All must be on `main` and deployed: `forge deploy -e production`.
2. **Reset the demo** on the day you record: Jira's gear, top right > **Marketplace apps** > **Asked &
   Answered**, on the left > **Load the demo again**. Don't send a test request after that: it makes the desk say 18 of 23.
3. **Check the AI is on.** Open "Cyber attacks on the council 2021-2025". If the panel isn't there, press
   **Asked & Answered** under the title, on this request and on "All consultant contracts signed in 2025". The **AI
   check** must show both green and grey parts.
4. **Check scene 6.** On the portal, type "how many drivers got tickets in 2025". The first result must be **Parking fines
   issued in 2025 by street**, with "Councils call this parking fines." under it.
5. **Check Teamwork Graph.** The app's Settings should say "Search index: ready". If not, drop that sentence.
6. **Open these tabs, in order,** signed in as the site admin, browser zoom 125%, bookmarks bar hidden, notifications off:
   1. Records desk, **Open requests**.
   2. Records desk, **Repeat map**, **City**.
   3. "Cyber attacks on the council 2021-2025".
   4. "All consultant contracts signed in 2025".
   5. The customer portal's **Information request** form, in a private window, signed in as a customer.
   6. Rovo chat with **Records Officer** open.
   7. Rovo search: the box at the top of Jira.
   8. A terminal with Claude Code connected to the app ([MCP.md](demo/MCP.md)), the question typed but not sent.
7. **Record scene 5 last.** Sending its reply closes that request, so the desk then says 16 of 21. Film the desk and city
   for scene 8 while you film scenes 2 and 3.
8. **Record the screen first, at 1920×1080, one file per scene.** Move the mouse slowly. Stop for one second before and
   after every click: that second is where the zoom goes. Record the voice afterwards, over the finished picture.

## Scene by scene

Captions are the text on screen, 3 to 8 words each, so the story also works with the sound off.

### 1. The hook (0:00–0:14)

**On screen:** `docs/video/intro.mp4` (12 seconds), then hold its last frame. Start speaking at once. Pause after "five
hours", so that "Asked and Answered" lands when the name appears, at about 9 seconds. The clip has its own text.

### 2. The desk (0:14–0:40)

| You say | You do | Caption |
| --- | --- | --- |
| In the UK, anyone can ask… twenty working days to answer. | Cut straight to tab 1, the whole Jira window. Hold still. | By law: 20 working days to answer |
| This is a records team's desk… Twenty-two requests are open. | Slow zoom toward the headline. | |
| For seventeen of them… | Rest on the big **17 of 22**. | 17 of 22 already answered, in full or part |
| The app only suggests. The officer decides. | Zoom back out. | It suggests. The officer decides. |

Small, bottom left, through scenes 2 and 4 to 7: **"Live on a Jira site · Wrenmouth is a fictional council"**. Only over
footage from the real site, never over the sandbox.

### 3. It's real (0:40–1:14)

| You say | You do | Caption |
| --- | --- | --- |
| Does this really happen? This is the real log… Nine thousand requests. | Tab 2. Press **Barnet's real log**. The towers rise. | Barnet Council's real log · 9,049 requests |
| Every tower is a subject people keep asking about. | Let the city settle. | |
| No known next of kin: sixty-nine times. | Click the label **69 No Known Next of Kin**. The list of requests opens. Hold for two seconds, then **Close**. | Asked 69 times since 2022 |
| We wrote our test down before we ran it. | Press **Play the years**. It runs for 12 seconds. | Test written down before it was run |
| Thirty-six percent… | The big number turns to **36%** when the years finish. Trim the clip so it lands on this line. | Barnet: 36% answered before (29% to 42%) |
| At Camden, twenty percent. | Hold. | Camden: 20% (16% to 26%) |
| For Barnet alone, we estimate… | Hold. | ≈ 4,550 officer hours, ≈ £114,000 a year (estimate) |

Small, all through: "Barnet's and Camden's published FOI logs, Open Government Licence v3.0. Sample judged by an AI model."

### 4. One request, start to finish (1:14–2:06)

The scene that matters most. Give it the most room.

| You say | You do | Caption |
| --- | --- | --- |
| Here is one request… in the same week. | Tab 3. It opens on **Partly answered before**. | 12 journalists, one question |
| Claude, running on Atlassian, reads… | Zoom to the **AI check**. | Claude reads it part by part |
| The earlier years were answered before. Twenty twenty-five is new. | Point at the green ticks, then the grey parts. Quiet for a second. The AI may count 2 of 4 or 3 of 6 parts: both fit these words. | Answered before · still new |
| One press sends only the new parts… | Press **Ask the teams for the … new parts**. Hold until every sub-task shows, with team and date. | Only the new parts go to the teams |
| Then the app drafts the reply. The old parts are filled in… | Press **Draft answer from FOI-…**, then **Go to the gap**. | Drafted from the earlier answer |
| It can't be sent until the gaps are filled. | Rest on the highlighted "[add the new information here…]". | No gaps can slip out |
| And when it's ready, one send answers all twelve. | Rest on **Then send the same answer to the other 11 requests in this round-robin**. Don't send. | One send answers all 12 |

### 5. Safe to send (2:06–3:02)

| You say | You do | Caption |
| --- | --- | --- |
| This one asks for consultant contracts… One press drafts the reply. | Tab 4, **Answered before**. Press **Draft answer from FOI-…**. | Every part answered before |
| The spreadsheet from March goes with it. But reusing… the file is safe too. | Scroll to **Files to send with the letter**. | Safe to reuse? Check the file |
| In 2023, Northern Ireland's police… officers and staff. | Hold on the box, still. No clicks. | Police Service of Northern Ireland, 2023: fined £750,000 (ICO) |
| So the app opens every file first. | Press **Use the demo's file**. | Checked before it's uploaded |
| A hidden sheet: thirty-six staff contacts. It won't send it. | Zoom to the red card. Quiet for a second. | Hidden sheet: 36 staff contacts |
| One press keeps only the visible cells. | Press **Send only the visible cells, as CSV**. The card turns to **Checked**. | A clean copy, nothing hidden |
| Then the privacy check takes… | Press **Send to requester**, then **Remove 3 and continue**. | Personal details, caught before sending |
| …and the officer sends both. | Press **Send now** and cut the reload. Rest on the reply with its file. | The officer sends both |

### 6. The next person (3:02–3:22)

| You say | You do | Caption |
| --- | --- | --- |
| Now the next person can find it. | Tab 5, the empty search box. | The public sees this |
| People don't use council words. They ask how many drivers got tickets. | Type "how many drivers got tickets in 2025", at a normal speed. | In their own words |
| The app knows councils call that parking fines… | Zoom to the first result and its line **Councils call this parking fines.** | "Drivers got tickets" → parking fines |
| …before anyone sends a request. | Point at **This answers my question**. Don't press **Send**. | Answered before it's sent |

### 7. Rovo, Teamwork Graph and MCP (3:22–3:52)

Full screen, one after the other, with the product's name as the caption. Cut every wait.

| You say | You do | Caption |
| --- | --- | --- |
| The Records Officer is a Rovo agent… until you say yes. | Tab 6. Ask "What's due this week, and what's been asked before?" Show the answer. | Rovo agent: Records Officer |
| Answers published by other councils… | Tab 7. Search "pothole compensation". Ashmere's answer is under **Published FOI answers**. | Teamwork Graph: other councils' answers |
| And the same twelve tools… over MCP. | Tab 8. Send the question. Zoom to `asked-answered - desk-summary (MCP)`. | MCP: the same 12 tools |

### 8. Close (3:52–4:16)

**On screen:** the city from tab 2, still, on Barnet, for the money line. Caption: "≈ £57,000 a year back, if reuse saves
half the time". Cut to the desk on "Asked and Answered". Then `docs/video/outro.mp4`, 7 seconds, no voice.

## Editing

1. **Zoom on clicks,** 1.3× to 1.6×, easing in over half a second and out over half a second. One zoom at a time. Any
   editor does this; only build it in Remotion if everything else is finished.
2. **Cut every wait:** page loads, Rovo thinking, the camera flying. Hard cuts between scenes, no transitions.
3. **Captions:** white on a dark band at the bottom, one at a time, on screen for at least two seconds.
4. **Sound:** an ElevenLabs voice over a very quiet music bed. The music is made in code, so there's none to license.
5. **Subtitles:** YouTube Studio > Subtitles, upload `docs/video/subtitles.srt`, choose **With timing**.
6. **Watch it once with the sound off, and once on a phone.** If you can't follow it, a caption is missing or a zoom is
   too far out.
7. Thumbnail `docs/img/thumbnail.png`. Title: "Asked & Answered: FOI requests answered from the answers you already gave".
   Upload as **Public** and put the link in Devpost.

## If something goes wrong

- **No AI check on the site:** record scene 4 in the [sandbox](https://te-tee.github.io/asked-and-answered/?notour=1#FOI-71)
  and take the "Live on a Jira site" line off. Its AI is simulated and says so, so leave that label in the picture.
- **Ask the teams says there's no sub-task type:** press **Load the demo again**, or record scene 4 in the sandbox.
- **The portal doesn't find parking fines from "drivers got tickets":** the new code isn't deployed. Deploy, or type
  "parking fines 2025" and say: "A resident starts typing parking fines, and the published answer appears, before anyone
  sends a request."
- **The file box or its demo file isn't there:** the new code isn't deployed. Deploy, or record scene 5 in the
  [sandbox](https://te-tee.github.io/asked-and-answered/?notour=1#FOI-61) without the "Live on a Jira site" line.
- **"Jira didn't accept…" on Send:** attachments are switched off for the project. Nothing was sent. Switch them on, or
  record the send in the sandbox.
- **The privacy check finds something different:** keep it if it removes the staff member's details.
- **Rovo answers differently:** keep any answer that lists due requests and earlier answers. If Rovo fails, record the
  sandbox's Rovo page (`?notour=1#rovo`).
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
| Barnet: ≈ £57,000 a year back | [SAVINGS.md](proof/SAVINGS.md): **only if** reuse saves half the time a repeat takes, which nobody has measured. Keep the "if". |
| 468,780 requests a year to UK councils | [mySociety](https://www.mysociety.org/2019/04/30/understanding-foi-in-local-government/), an estimate for 2017, the latest count we found |
| 2.5 million hours a year | 468,780 × 5 h 21 min ([SAVINGS.md](proof/SAVINGS.md)), our own sum |
| 15 working days for a new question, 16 for one answered before | The median in Barnet's log, repeats as matched by the app ([ONTIME.md](proof/ONTIME.md)) |
| The three hashes and the fingerprint | The real ones of request FOI-476, rebuilt with `src/engine/receipt.js` |
| No Known Next of Kin, 69 times | The tower of that name in the city: 69 requests from April 2022 to August 2026 (`ui/src/data/barnet-city.json`). The log has titles only, so don't say the answers were the same. |
| Northern Ireland, 2023: a hidden sheet, 9,483 officers and staff, £750,000 | [ICO, October 2024](https://ico.org.uk/about-the-ico/media-centre/news-and-blogs/2024/10/what-price-privacy-poor-psni-procedures-culminate-in-750k-fine). The sheet held surnames, initials, ranks and roles. |
| 36 staff contacts | The demo's made-up spreadsheet (`scripts/make-sample-register.mjs`): 37 rows with its heading |
| 17 of 22; 12 journalists; 2 of 4 parts, or 3 of 6; every part of the contracts request | The demo council after **Load the demo again** |
| Answered last March | The earlier consultancy answer closes 268 days before **Load the demo again**, so it falls in March for a demo loaded from 25 November to 24 December. Loaded later, say "last spring", and "the spreadsheet from then". |

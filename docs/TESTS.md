# What the tests check

`npm test` runs every test in under a minute, with no Atlassian site. Most of the tests load the full demo (82
requests, a disclosure log and two neighbouring councils) into an in-memory Jira, Service Management and Confluence,
then drive the app's real backend code: resolvers, triggers, Rovo actions and the demo loader. The same fake site runs
the [sandbox](https://te-tee.github.io/asked-and-answered/). CI runs the tests and both builds on every pull request.

## In `npm test`

| Area | What is checked | Files |
| --- | --- | --- |
| Legal deadlines | Due dates under UK FOIA and EIR, Scotland's FOISA, US FOIA and Germany's IFG, with each nation's bank holidays. Clarifications, fees, extensions and pauses follow each law's own rule, and every line of the "how this date was worked out" explanation cites its section. On-time rates use the ICO's own bands. | [clock](../test/clock.test.js), [holidays](../test/holidays.test.js), [compliance](../test/compliance.test.js) |
| Asked before | Matching, the second look for everyday words, years and months, case numbers, round-robins, subject districts, the repeat map and city, the replay that never sees an answer given later, "Likely soon", other councils' answers, and the check that a refusal doesn't contradict an earlier release. | [matcher](../test/matcher.test.js), [secondlook](../test/secondlook.test.js), [text](../test/text.test.js), [groups](../test/groups.test.js), [districts](../test/districts.test.js), [map](../test/map.test.js), [replay](../test/replay.test.js), [checked](../test/checked.test.js), [history](../test/history.test.js), [csv](../test/csv.test.js), [seasons](../test/seasons.test.js), [neighbours](../test/neighbours.test.js), [consistency](../test/consistency.test.js) |
| Answering | Drafts from earlier answers, with gaps for what's new. Sending, closing and the round-robin; sub-tasks for each team's part, with their dates. Draft all, and matching when a request arrives. | [answer](../test/answer.test.js), [draft](../test/draft.test.js), [parts](../test/parts.test.js), [batch](../test/batch.test.js), [arrival](../test/arrival.test.js) |
| Privacy and proof | Personal details found and removed before anything is published or leaves Atlassian; the requester never named; people who can't see a request get nothing from it; a request's text can't slip instructions to the AI; brief outages retried and a create never repeated; the file check on workbooks, Word files and PDFs with something hidden in them, and on ones without; a stopped file never sent, a checked one sent with its letter; proof of release, including the [stand-alone checker](../scripts/verify-receipt.mjs) agreeing with the app. | [privacy](../test/privacy.test.js), [filecheck](../test/filecheck.test.js), [filesend](../test/filesend.test.js), [security](../test/security.test.js), [service](../test/service.test.js), [http](../test/http.test.js), [receipt](../test/receipt.test.js) |
| AI, Rovo, MCP, Teamwork Graph | The AI checks' prompts and how their answers are read, the Records Officer's 12 actions (the same tools as the MCP server), saving nothing without a yes, and the Teamwork Graph connector. | [ai](../test/ai.test.js), [rovo](../test/rovo.test.js), [recheck](../test/recheck.test.js), [graph](../test/graph.test.js) |
| Install and demo | The demo loader, including resuming without filing anything twice and reloading cleanly; setup and reading a team's past replies; and **Check this site**, the ten checks a judge can run on their own install. | [seed](../test/seed.test.js), [scenario](../test/scenario.test.js), [setup](../test/setup.test.js), [sitecheck](../test/sitecheck.test.js) |
| The numbers on the pages | Every figure on [JUDGES.md](../JUDGES.md) and the proof pages must match the result file it came from, so a page can't drift from what was measured. | [judges](../test/judges.test.js) |

## Outside `npm test`

- **Accessibility:** axe-core (WCAG 2.2 A and AA) finds nothing on 18 screens and the states behind their buttons, in
  light and dark. Every keyboard stop shows a focus ring, and nothing moves with reduced motion on
  ([scripts/a11y](../scripts/a11y)).
- **The guided tour, walked end to end** by a script that presses every button the tour asks for, in light and dark.
  It fails if a step can't find what it points at, or the tour card covers it.
- **Every other way through the tour**: Skip on every step, Back from the end, each chapter, Close and reopen, a
  reload mid-tour, and no tour on the check page. The same script checks that sending a reply asks Jira's issue view to
  reload, so the reply shows in the comments at once.
- **The proof figures reproduce** from the councils' published logs with the scripts in
  [scripts/proof](../scripts/proof), and the pre-registrations were committed before each replay.
- **Proof of release, independently:** `node scripts/verify-receipt.mjs docs/demo/sample-receipt.json` checks a
  receipt with Node's own SHA-256 and none of the app's code.

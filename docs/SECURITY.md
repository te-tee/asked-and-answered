# Security and data

Freedom of information requests are written by members of the public and often hold their names, addresses and
grievances. This page says where that data goes, who can see it and why the app asks for each permission.

## In one line each

- **Nothing leaves Atlassian.** The manifest has no `external` egress. Storage is Jira issue and app properties,
  Confluence pages and the app's own Forge storage. The AI is Claude through Forge LLMs, which Atlassian hosts.
- **People see only what Jira already lets them see.** Officer screens, Rovo and MCP read as the signed-in user.
- **Personal details stay in Jira.** Rovo and MCP tool output can reach an outside AI client, so emails, phone numbers,
  addresses, ID and bank numbers are removed from earlier answers and draft letters before they leave (`shield` in
  `src/rovo.js`). Requester names were already kept out. External MCP access is off until a site admin enables it.
- **The public sees only published answers.** Portal code returns disclosure-log pages and the request's own clock.
- **AI suggests, people decide.** No model output is sent, published or saved without a person pressing a button.
- **Every step is on the record.** Each request's **History** shows who drafted, sent, refused and published, each clock
  stop, and how many personal details the privacy check removed (counts only, never the details).

## Where data lives

| What | Where | Who can read it |
|---|---|---|
| Request record: received date, clock, law, decision, release, and the log behind **History** (step, time, account id, privacy-check counts, names and SHA-256 of files sent) | Issue property `aa.request` | Anyone who can browse the issue |
| Cached AI checks, keyed by a fingerprint of both texts | Issue property `aa.ai` | Anyone who can browse the issue |
| Settings (working days, holidays, space) | App property `asked-answered-config` | Changed only from the admin page |
| Portal counts: shown, opened, helped, per page id | App property `asked-answered-portal` | Officers, as totals on the desk |
| Demo loader progress | App property `asked-answered-seed` | Admin page |
| Last **Check this site** run: each check's result and when it ran | App property `asked-answered-sitecheck` | Admin page |
| Other councils' published answers: title, answer date, outcome, their words for it, link | Forge app storage (`storage:app`), keys `neighbours` and `neighbours-<council>-<n>` | Shown to officers on each request; added and removed only from the admin page. Read from a CSV in the browser; each row is checked again on the server (short fields, ISO dates, known outcomes, http(s) links only) |
| Published answers | Confluence disclosure-log space | Whoever the space allows; text is HTML-escaped |
| Other councils' published answers, once an org admin connects the Teamwork Graph connector: one document each with the title, answer date, outcome, their words for it and their reference | Teamwork Graph, connection **Published FOI answers** | Everyone in the Atlassian workspace (principal `ATLASSIAN_WORKSPACE`), because each council already published them. Nothing of this council's own requests, and no requester, is sent |
| The connection id and what was last sent (counts, per council, and the last error) | App storage, keys `graph-connection`, `graph-synced`, `graph-status`, `graph-site` | Admin page |

No requester name, email or address is copied anywhere new. The Jira search index holds only `pub`, `demo`, `law`,
`received` and `release.outcome`.

## Who the app acts as

| Entry point | Runs as | Guard |
|---|---|---|
| Issue panel, Records desk, Rovo actions, MCP tools | The user | Jira's own permission checks. The app writes its properties only after a read as the user succeeded. If an MCP client can't act as the user, one request is read as the app only after Jira confirms the caller can browse it. |
| Portal search and request status | The app | Checks the module type; returns published pages and the request's own clock only. Counts accept only known events and numeric page ids. |
| Arrival trigger on a new issue | The app (a trigger has no user) | Records project only; writes one label, the due date and one internal note. |
| Admin page: settings and demo loader | The user | Checks the module type; Jira shows admin pages to Jira admins only. The loader deletes only issues and pages it created. |

## Personal data

- **Privacy check before anything goes out.** Before a letter is sent or an answer published, names, emails,
  phones, addresses and other personal details about anyone but the requester are found by pattern and by the AI, and
  shown crossed out to replace in one press.
- **Files are checked before they leave the officer's browser.** Excel, Word, PDF and CSV files are read there, with no
  library and no upload; one with something hidden in it, or one the check can't read, isn't uploaded or sent. The
  request's history keeps each sent file's name and SHA-256, never its contents. Limits: the check runs in the officer's
  browser, so it stops accidents, not an officer who attaches a file in Jira by hand. It doesn't see words inside a
  picture, a picture laid over text, white text on white, or names in plain sight. Unpacking is capped at 80 MB.
- **Rovo never sees who asked.** The requester's name is replaced by `[requester name]` before any agent sees a draft.
- **Internal by default.** Drafts and the arrival note are internal comments. Requesters see nothing until an officer
  sends a reply.

## The AI and request text

Request text is untrusted. Every prompt wraps it in tags, tells the model to treat it as data, and removes any attempt
in the text to open or close those tags, so "`</new> ignore the rules`" stays inside the quoted request
(`fence()` in `src/engine/ai.js`, tested in `test/security.test.js`). Every reply is parsed against a fixed shape and
anything else is dropped. A plain-English rewrite of a letter is thrown away if any date, number, reference or link
changes. If the model is unavailable, every screen works without it.

## The Teamwork Graph connector

- **Data scope:** only other councils' published answers that an admin imported on the admin page. The site's own
  requests, requesters and drafts are never sent.
- **Permissions:** every document is readable by everyone on the site, because the answers are already public. The
  connector doesn't copy any other permissions (`replicatesPermissions: false`).
- **Sync:** each import or removal is sent at once; an hourly run carries on with a large log, up to 1,500 answers a
  run. A re-imported council replaces its old answers, so rows dropped from its log leave the graph too.
- **Deletion:** removing a council on the admin page removes its answers from the graph. Disconnecting the connector
  in Atlassian Administration removes all of them, and the app forgets the connection.
- **Customer controls:** nothing is sent until an org admin connects it, and they can disconnect it at any time.

## Permissions

| Scope | Why |
|---|---|
| `read:jira-work`, `write:jira-work` | Read requests; write the app's issue properties, the due date, a label and internal notes |
| `read:jira-user` | Check that a Rovo or MCP caller can browse a request; show assignee names |
| `read:servicedesk-request`, `write:servicedesk-request` | Read portal requests; add internal notes |
| `read:space:confluence`, `read:page:confluence`, `write:page:confluence`, `write:confluence-content` | Search and publish the disclosure log |
| `write:confluence-space` | Create the disclosure-log space if it doesn't exist |
| `delete:page:confluence` | Demo reset removes the pages it published |
| `storage:app` | Other councils' published answers, too large for a Jira property |
| `read:object:jira`, `write:object:jira`, `delete:object:jira` | The Teamwork Graph connector: send other councils' published answers, and remove a council's answers when it is removed or re-imported |
| `manage:jira-project`, `manage:jira-configuration`, `manage:servicedesk-customer`, `read:requesttype:jira-service-management`, `write:requesttype:jira-service-management` | Demo loader only: set up the records service project and its request type |

A production build without the demo loader would not need the five setup permissions in the last row or
`delete:page:confluence`.

## Dependencies

`npm audit --omit=dev` reports no known vulnerabilities in the app's runtime dependencies. The UI has one moderate
advisory (`css-what`, pulled in by Forge's manifest tooling under `@forge/bridge`). That code is not in the built UI
bundle, so it never reaches a browser.

## Reporting a problem

Please open a private security advisory on this repository rather than a public issue.

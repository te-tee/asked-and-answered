# MCP in two minutes

The Records Officer's twelve tools are also an MCP server, so Claude Code or any MCP client can use them. They run as
you, with your Jira permissions. Personal details are taken out of anything that leaves Atlassian:
contact details by pattern, and names by the AI check when it's on. Nothing is sent or published from here.

## Connect

1. In [Atlassian Administration](https://admin.atlassian.com), open **Apps > Sites > your site > Connected apps >
   Asked and Answered**. It's listed twice, for Jira and for Confluence. On **each**, open **View app details**, and
   under **Tools** press **Enable tools**.
2. In a terminal:
   ```
   claude mcp add --transport http asked-answered https://mcp.atlassian.com/forge/a6042d97-4407-4bbe-9670-d4ad8e6abf1e
   ```
3. Start `claude`, type `/mcp`, choose **asked-answered** and sign in with your Atlassian account (OAuth, no API key).
   It should list **12 tools**.

## Ask three things

With the demo loaded (Jira **Settings > Apps > Asked & Answered > Load the demo**):

| Ask | Tools it uses | What the answer should say |
| --- | --- | --- |
| What's due this week in FOI, and what's been asked before? | `desk-summary` | The requests due soonest, the overdue one, and how many open requests can reuse an earlier answer. |
| Has the open request about cyber attacks on the council 2021-2025 been asked before? What did we release, and what's new? | `desk-summary` or `ready-drafts` to find it, then `find-asked-before` | An earlier answer covering 2021 to 2024 (released in part, no ransom paid), with 2025 new. One of 12 near-identical requests. |
| Draft the reply to "All consultant contracts signed in 2025" from its earlier answer. Don't save it. | `ready-drafts` to find it, then `draft-response` | A letter built from the earlier answer, addressed to "[requester name]", with the contract manager's name, phone number and email taken out. Nothing saved. If that request is already answered, it says so and drafts nothing. |

The tools take a request's key, so Claude finds the key first: you'll see two tools on the last two asks. If you know
the key, name it ("Has FOI-71 been asked before?").

## What a judge sees

Claude Code names each tool as it calls it (for example `asked-answered - find-asked-before (MCP)`). The answers come
from the site's own requests, so they change if you change the requests.

## Seen on production

Claude Code against the production install, 21 Dec 2026.

![Claude Code lists the twelve tools](../img/live-mcp-tools.png)

![The desk answer: due this week and asked before](../img/live-mcp-desk.png)

The third ask showed a gap: the reused letter kept the contract manager's name, which no pattern finds. That run also
drafted a request that had been answered that day. Both were fixed the same day, by running the AI name check the
officer runs before sending on everything the tools return, and by having `draft-response` say when a request is
already answered. After the redeploy, the same earlier answer comes back with the name, phone number and email taken
out, and the answered request gets no second letter:

![After the fix: FOI-173's answer with the name removed, and FOI-229 already answered](../img/live-mcp-after-fix.png)

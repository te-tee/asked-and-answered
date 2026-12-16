---
name: clear-the-ready-pile
description: Draft replies for every open freedom of information request that an earlier answer already covers, check them for personal details, and save them as internal notes for the officer. Use when someone asks to draft everything that's ready, clear the quick ones, or get ahead of the deadlines.
---

# Clear the ready pile

Requests that were already answered are the quickest to clear. This skill drafts all of them at once, checks each
draft for personal details, and, only with the user's yes, saves the drafts as internal notes. The officer still reads
and sends each one from the Asked & Answered panel.

## Steps

1. Call `ready-drafts` (with `projectKey` if the user named a project). It returns up to six drafts, soonest deadline
   first. A round-robin appears once, at its lead request.
2. For each draft, call `privacy-check` with the letter as `text` and its `issueKey`. Note any findings.
3. Report one line per draft: key, title, deadline, the earlier answer it reuses, and either "no personal details" or
   what the privacy check found (kind only, for example "1 phone number"). Mark drafts with `needsEdit` as needing the
   new years filled in. Don't paste every letter: offer to show any one in full.
4. Ask: "Save these N drafts as internal notes on <keys>? The requesters see nothing." List the keys.
5. Only after the user says yes, call `save-ready-drafts` with exactly those keys. Report what was saved and skipped.

## Rules

- Never send, answer or publish. Saving an internal note is the only change, and only after the user's yes.
- If a privacy finding is in a draft, say so before asking to save, and suggest the officer removes it in the panel.
- Don't name requesters. Drafts keep "[requester name]".
- Dates are operational deadlines, not legal advice.

---
name: answer-from-earlier
description: Answer a freedom of information request from what the team already released. Use when an officer asks whether a request has been asked before, wants a reply drafted from an earlier answer, or asks why a request is due on a given date. Finds the earlier answer, explains the match, drafts the letter and leaves sending to the officer.
---

# Answer from an earlier answer

Asked & Answered keeps every request's legal clock and every answer the team has given. This skill turns "we've
answered this before" into a reviewed draft in three calls. It never sends a letter and never publishes.

## Steps

1. Call `find-asked-before` with the request key (or the current request). Report each match with its label and the
   `why` sentence exactly as returned. If there are no matches, say it is a new request and stop.
2. Call `request-clock` for the same key and give the deadline as returned, so the officer knows how much time is left.
3. Call `draft-response` with the request key. Pass `sourceKey` only when the officer named a different earlier answer.
   Show the letter, then say nothing has been sent. If `needsEdit` is true, point to the square brackets: the new
   years must be filled in before the letter can go.
4. If the officer wants the draft kept on the request for a colleague, repeat what you will save and ask "Record this?".
   Only after a yes, call `save-draft-note` with the request key, the letter exactly as agreed and the `sourceKey`.
   The note is internal: the requester does not see it.
5. Sending is the officer's step: the Send button in the Asked & Answered panel on the request.

## Rules

- Matches are suggestions. The officer checks the earlier answer before reusing it.
- Use only what the tools return. Don't add figures, documents or exemptions.
- Dates are operational deadlines, not legal advice.
- Don't name requesters.

## Example

```
find-asked-before  issueKey: FOI-61
→ FOI-5 Asked and answered: shares "consultancy", "contracts", "2025" (similarity 85%). Both ask about 2025.
request-clock  issueKey: FOI-61
→ FOIA · 18 working days left (due 15 January 2027)
draft-response  issueKey: FOI-61
→ "We have already published this information …" (nothing sent)
```

---
name: weekly-records-review
description: Run the records team's weekly review of freedom of information requests. Use when someone asks what is due this week, what is overdue, which open requests were asked before, which round-robins are open, or which answers should go on the disclosure log next.
---

# Weekly records review

One call to `desk-summary` gives the whole picture for a project. This skill says how to read it out so a records
manager can run the weekly meeting from it.

## Steps

1. Call `desk-summary` with the project key if the user gave one (otherwise the configured project). Use `days` only
   when the user asks for a different window, for example `days: 14` for a fortnight.
2. Call `deadline-forecast` for the same project. Open the review with one line on the on-time rate for the last 12
   months and its band (Good, Adequate or Unsatisfactory, the ICO's self-assessment bands). If `ifAtRiskGoLate` is a
   lower band than `ifAllOnTime`, say which at-risk requests decide it.
3. Report in this order, one line per item:
   - **Overdue and due in the window:** key, title, deadline as returned.
   - **Asked before:** open requests that an earlier answer covers, with the earlier key and whether it is already on
     the disclosure log. These are the quickest to clear.
   - **Round-robins:** the lead request and how many near-identical requests it stands for. One answer covers them all.
   - **Publish next:** answers asked three or more times that are not on the disclosure log yet.
   - **Disclosure log:** how many answers are published and how often the portal showed them to people about to ask.
4. For any single request the user picks, call `find-asked-before` to explain the match, or `request-clock` to explain
   the date.
5. Close with the counts line: open, overdue, due in the window, paused.

## Rules

- Publishing and sending are the officer's steps in the Asked & Answered panel. Don't offer to do them.
- Dates are operational deadlines, not legal advice.
- Don't name requesters.

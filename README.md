# Asked & Answered

A public-records request desk for Jira Service Management. Every Freedom of Information request is checked against
everything you've already released, and every answer you release stops the next identical request before it's filed.

Built for Atlassian Codegeist 2026 (Apps for Specialized Industries).

> Work in progress, built milestone by milestone. Each milestone is its own pull request; merge them in order.

## What's in so far

- **The legal clock** (`src/engine/clock.js`): due dates in working days with each law's own rules and holidays.
  UK FOIA and EIR (bank holidays in any part of the UK, as s.10(6) says), Scotland FOISA, US FOIA (federal holidays,
  tolling, unusual circumstances) and Germany's IFG (one calendar month). Clarification, fees notices and extensions
  re-time the request, and every line of the explanation cites the rule it applied.
- **Holiday calendars** computed from rules for any year (`src/engine/holidays.js`), checked against GOV.UK and OPM.
- **Issue panel** with the clock, and **settings** (default law, time zone, office closures). The clock also keeps
  Jira's own Due date field in step, so queues, filters and SLAs see the legal deadline.
- **"Asked before" matching** (`src/engine/matcher.js`, `src/engine/text.js`): deterministic and explainable. Each
  request becomes a bag of concepts (phrases like "parking fines" = "PCNs" = "penalty charge notices", synonyms,
  light stemming, FOI boilerplate dropped), compared by TF-IDF cosine with the title weighted double. Years are
  compared separately, calendar and financial, so a match is labelled *Asked and answered*, *Partly answered*
  ("covers 2021–2024; 2025 is new"), *Same question, other years* or *Related*, with the shared words highlighted.
  Matching only suggests; the officer decides.
- **Round-robin and repeat detection** (`src/engine/groups.js`): near-identical requests arriving within three weeks
  form one group to answer once; subjects asked again and again form repeat clusters (a round-robin counts once),
  and a cluster with three asks and nothing published is a "publish it" candidate (the US FOIA rule of three).
- **Demo world** (`src/seed/scenario.js`): Wrenmouth City Council (fictional), 60 answered requests and 22 open ones,
  dated relative to the day it's loaded. The tests use it to keep the matcher honest: true repeats, the same question
  for other years, and subjects that share words but aren't the same question.

## Develop

```bash
npm install
npm test                      # engine + backend tests (in-memory Jira, no site needed)
npm --prefix ui install
npm run build                 # builds the Custom UI into ui/dist
```

Deploy steps come with the last milestone.

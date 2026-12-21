# Accessibility checks

Three scripts that open the sandbox build in headless Chrome.

- `axe.mjs light|dark` runs axe-core (WCAG 2.0, 2.1 and 2.2 A and AA, plus best practice) on 18 screens: the desk, Repeat map, the city (the demo council's and Barnet's), Deadlines, the issue panel, the portal, Rovo and admin, and the states behind a click (an answer draft, a refusal with the consistency check, portal search results, a map lane's detail, Draft all, Rovo drafts, the queue, a published page with its proof of release, and the receipt check page). It exits 1 if anything fails.
- `tour.mjs light|dark` walks the guided tour end to end, pressing every button it asks for, and fails if a step can't find what it points at or the card covers it.
- `tour-paths.mjs` takes every other way through the tour: Skip on every step without pressing anything, Back from the end, each chapter from the welcome card, Close and reopen, a reload mid-tour, and the check page, where no tour may open. It also sends a reply from the panel and checks that the app asks the issue view to reload, so the reply shows in Jira's comments at once.
- `kbd.mjs` tabs through four screens and reports every stop without a visible focus ring, opens a map lane with Enter, and checks that nothing animates when reduced motion is on.

```
npm --prefix ui run build:sandbox
(cd ui/sandbox-dist && python3 -m http.server 8765) &
cd scripts/a11y && npm i --no-save axe-core puppeteer-core @sparticuz/chromium
node axe.mjs light && node axe.mjs dark && node tour.mjs light && node tour.mjs dark && node tour-paths.mjs && node kbd.mjs
```

Last run (21 Dec 2026): 0 violations on all 18 screens in both themes; the tour walked end to end in both; every keyboard stop has a focus ring; no motion with reduced motion on. Automated checks catch roughly a third of real accessibility problems, so this is a floor, not a certificate.

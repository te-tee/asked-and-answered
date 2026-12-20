# Claude checks the published pairs

Settings > Check the proof with Claude runs Claude, through Forge LLMs on Atlassian, over the 300 published judged
pairs. It sees what the judges saw: two titles and two dates, never the score or the label. It asks the registered
question, *would the earlier answer help an officer answer the new request?*, and answers same, partly, different or
unclear. Same and partly count as useful. Unclear is counted, and left out of the shares, like a person's "can't tell".

Run on production on 20 Dec 2026. The exported rows are in [claude-check.json](claude-check.json), and
`node scripts/proof/agreement.mjs` writes the figures below to [agreement-results.json](agreement-results.json).

**Claude gave a verdict on about half the pairs. Where it did, it agreed with the strict AI judge on 132 of 154 (86%).**

| | Pairs |
|---|---|
| Checked | 299 of 300 (one pair, B100, got no answer) |
| Unclear from the titles | **145 of 299 (48%)** |
| Same / partly / different | 6 / 115 / 33 |
| Agrees with the AI judge, where Claude gave a verdict | **132 of 154 (86%; 79% to 90%)** |
| Judged useful by the AI judge, all 154 pairs | 99 of 154 (64%) |
| **Judged useful by the AI judge, when Claude says same or partly** | **99 of 121 (82%; 74% to 88%)** |

**Where they disagree.** Claude never called a pair the AI judge accepted "different". All 22 disagreements are pairs
the AI judge turned down and Claude called same or partly. So Claude reads the rule a little more loosely than the AI
judge, and more strictly than the two people (see [BLIND.md](BLIND.md)).

**The unclear half.** Most are short, general titles: "Potholes" against "Potholes", "Fleet" against "Fleet",
"Noise complaints" against "noise complaints". Claude says the titles don't show what was asked or for which period.
That is fair: from titles alone nobody can tell. 47 of the 145 (32%) were pairs the AI judge had accepted.

**On the 100 blind pairs.** Where Claude and the person both gave a verdict, they agree on 53 of 55 (the entrant) and
53 of 54 (the second person). Every pair Claude called same or partly there, 43 of 43, both people called useful.

**How far to trust this.** Claude here is the same family of model as the AI judge, so this is AI checking AI, and
it is not independent of it. It shows the strict labels hold up when a model reads them again without the score. In
the app, the AI check reads the requests' full text and the earlier answer, not just titles, so it has far more to go
on than this test gives it.

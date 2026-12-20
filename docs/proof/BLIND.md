# A person judges the pairs, blind

Written on 20 Dec 2026, before anyone judged, so the method can't bend to the result.

Every judged sample so far was judged by the AI assistant that built the matcher. This page adds a person.

## The set

100 of the 300 published judged pairs, drawn with a fixed seed (20261220): 34 from Barnet's pre-registered sample,
33 from Camden's and 33 from the fresh precision sample. They're shuffled into one order and numbered P001 to P100.
`node scripts/proof/blind.mjs` draws the same set. The judge sees [blind-pairs.json](blind-pairs.json): each new
request's title and date, and the earlier answer's title and date. [blind-key.json](blind-key.json) says where each
pair came from. The judge doesn't see it, or the matcher's score, or the earlier verdict.

## The rule

The pre-registered one, unchanged. **Useful**: it asks for the same information, or for the same information about an
overlapping place or period. **Not useful**: it only shares a topic, place or word. **Can't tell** is allowed when the
titles don't say enough. Those pairs are left out of the shares and counted.

## What we will report, whatever it says

`node scripts/proof/blind-score.mjs verdicts.csv [recheck.json]` writes `blind-results.json`. We report:

1. **The matcher's precision as a person judges it**: useful pairs out of those judged useful or not, with a 95%
   interval, overall and for each council. Every pair in the set was a match the matcher suggested.
2. **How often the person agrees with the earlier AI judge**, and Cohen's kappa. If they disagree a lot, the earlier
   precision figures were wrong, and we say so on [PRECISION.md](PRECISION.md) and on the judges' page.
3. **With Settings > Check the proof with Claude** (the app's own AI check, run on the same titles): the precision
   when the matcher and Claude both say the match is right, as the person judges it.

If the person's numbers are lower than the AI judge's, the person's numbers replace them wherever we quote precision.

## Results (added 20 Dec 2026, after judging)

The verdicts are in [blind-verdicts.csv](blind-verdicts.csv) and the scores in [blind-results.json](blind-results.json).

**The person called 83 of 94 pairs useful (88%; 80% to 93%). The AI judge had called 55 of the same 94 useful (59%; 48% to 68%).**
Six pairs were "can't tell" and are left out.

| | Person | AI judge, same pairs |
|---|---|---|
| All 94 pairs | **83 of 94 (88%)** | 55 of 94 (59%) |
| Barnet's pre-registered sample | 27 of 30 (90%) | 17 of 30 (57%) |
| Camden's pre-registered sample | 25 of 32 (78%) | 14 of 32 (44%) |
| Fresh precision sample | 31 of 32 (97%) | 24 of 32 (75%) |

**Where they disagree.** They agree on 66 of 94 pairs (70%; Cohen's kappa 0.31, fair agreement). All 28
disagreements go one way: the person said useful where the AI judge said not. The person never turned down a pair
the AI judge accepted. Most of the 28 are a specific request against an earlier answer with a broad title:

- "CCTV spend" against "CCTV"
- "Closure of public libraries" against "Libraries"
- "Properties exempt from Council Tax" against "council tax"
- "Parking restrictions on Hadley Green" against "Parking Restrictions Information"

The rule calls a pair that only shares a topic not useful. The AI judge read those pairs that way. The person read
them as the earlier answer probably covering the new question. From titles alone, nobody can say which reading is
right for any one pair.

**How far to trust the person's number.**

- **Not independent.** The judge is the person entering this app in the hackathon.
- **Quick.** The 100 pairs came back less than four minutes after the judge received them.
- **Blind as planned.** The judge worked from a plain copy of the same titles and dates, with no score, source or
  earlier verdict.

**What we do with it.** We said that if the person disagreed a lot, we would say so here and on
[PRECISION.md](PRECISION.md); this section and that page do. The disagreement would make the earlier precision
figures too low, not too high. So we keep the AI judge's stricter figures wherever we quote precision, and quote the
person's 88% beside them as the looser reading. The true figure is probably between the two.

## A second person (added 20 Dec 2026)

A second person judged the same 100 pairs, from the same titles and dates: a friend of the entrant who is studying for
a master's in data analytics. They are not an FOI officer and didn't build the app. Their verdicts are in
[blind-verdicts-second.csv](blind-verdicts-second.csv); `node scripts/proof/agreement.mjs` scores them in
[agreement-results.json](agreement-results.json).

**They called 75 of 86 useful (87%; 79% to 93%)**, with 11 not useful and 14 can't tell.

- **Against the entrant:** the same verdict on 92 of 100. All 8 differences are pairs the entrant called useful and
  they called can't tell. Where both gave a verdict, they agree on all 86. That is closer than two people usually
  agree, so we count it as one more reading, not as two independent ones.
- **Against the AI judge:** they agree on 66 of 86 (77%). Like the entrant, they never turned down a pair the AI judge
  accepted, and they accepted 20 it turned down.

**Claude** has also checked these pairs, in the app: [CLAUDE-CHECK.md](CLAUDE-CHECK.md).

**What we do with it.** The readings all go one way. None of the two people or Claude turned down a pair the AI
judge accepted. They differ from it only on how to read a broad earlier title. The AI judge is the strictest of the four, so its figures
stay the ones we quote.

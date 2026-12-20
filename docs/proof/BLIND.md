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

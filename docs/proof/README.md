# Proof

Every number in one table: [SUMMARY.md](SUMMARY.md).

Two pieces of evidence, kept apart on purpose.

1. **The replay, in the app** (Records desk → Repeat map). Every request in the project is replayed on the day it
   arrived, with only the answers given before that day, and drawn as the repeat map; a CSV export of any FOI log can
   be mapped the same way below it. On a real service project this is the team's own history. On the Wrenmouth demo
   it shows how the method works and proves nothing, and the page says so.
2. **The real-data test**, written down before it was run: [PREREGISTRATION.md](PREREGISTRATION.md). It runs the same
   replay (`src/engine/replay.js`) on five years of a London council's published FOI log (Open Government Licence
   v3.0) and judges a random sample of the suggestions (an AI model judged it; [BLIND.md](BLIND.md) adds a person). Results land in `RESULTS.md` as measured.

To run it:

```bash
node scripts/proof/replay-csv.mjs path/to/FOI-requests-received-2021-26.csv            # replay + sample to judge
# judge docs/proof/barnet-sample.csv into docs/proof/barnet-judged.csv (yes/no in the last column), then
node scripts/proof/replay-csv.mjs path/to/FOI-requests-received-2021-26.csv --judged   # writes RESULTS.md
```

Later write-ups, each with its own script under `scripts/proof/`: [PRECISION.md](PRECISION.md) (how often a strong match
is right), [NEIGHBOURS.md](NEIGHBOURS.md) (answered by a neighbouring council), [CONSISTENCY-CAMDEN.md](CONSISTENCY-CAMDEN.md)
(refusing what was released before), [ONTIME.md](ONTIME.md) (how often Barnet answers on time), [SAVINGS.md](SAVINGS.md) (what repeats cost, an estimate: `node scripts/proof/savings.mjs`) and [SEASONS.md](SEASONS.md) (subjects that come back at the same time every year:
`node scripts/proof/seasons.mjs barnet.csv camden.csv`).

The Repeat City's Barnet data (`ui/src/data/barnet-city.json`, titles and dates only, with addresses and other details
in titles removed) comes from the same replay: `node scripts/proof/city.mjs barnet.csv`.

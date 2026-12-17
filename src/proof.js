import { getConfig } from './store.js';
import { loadRecords, assertProjectKey } from './corpus.js';
import { replay, buckets } from './engine/replay.js';
import { today as todayFor } from './now.js';
import { addDays } from './engine/dates.js';

// The proof page: replay the project's own history as of each request's arrival. Read as the user.
const MAX = 1500;

export { buckets };

export async function proof(projectKey, { months = null } = {}) {
  const config = await getConfig();
  const key = assertProjectKey(projectKey ?? config.projectKey);
  const records = await loadRecords(key, config);
  const today = todayFor(config.timeZone);
  const from = months ? addDays(today, -Math.round(months * 30.44)) : null;
  const r = replay(records.slice(-MAX), { from, ruleOfThree: config.ruleOfThree });
  const demo = records.some((x) => x.doc?.demo);
  const { pairs, clusters, rrGroups, ...rest } = r; // clusters and rrGroups are for the repeat map, and hold requester details
  return {
    projectKey: key,
    today,
    demo,
    truncated: records.length > MAX,
    ...rest,
    // the timeline the page draws: one dot per request, coloured by what was known when it arrived
    timeline: pairs.map((p) => ({ key: p.key, received: p.received, kind: p.best?.kind ?? null, source: p.best?.key ?? null })),
    buckets: buckets(pairs),
  };
}

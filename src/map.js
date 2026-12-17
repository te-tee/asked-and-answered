import { getConfig } from './store.js';
import { loadRecords, assertProjectKey } from './corpus.js';
import { replay } from './engine/replay.js';
import { repeatMap } from './engine/map.js';
import { today as todayFor } from './now.js';

// The repeat map on the desk: the project's history replayed as of each request's arrival, grouped by subject.
// Read as the user, like the desk.
const MAX = 1500;

export async function repeatMapFor(projectKey) {
  const config = await getConfig();
  const key = assertProjectKey(projectKey ?? config.projectKey);
  const records = (await loadRecords(key, config)).slice(-MAX);
  const rep = replay(records, { ruleOfThree: config.ruleOfThree, examples: 0 });
  return {
    projectKey: key,
    today: todayFor(config.timeZone),
    demo: records.some((x) => x.doc?.demo),
    ...repeatMap(records, rep, { hoursPerRequest: config.hoursPerRequest, ruleOfThree: config.ruleOfThree }),
  };
}

import { getConfig } from './store.js';
import { loadCorpus, assertProjectKey } from './corpus.js';
import { findMatches } from './engine/matcher.js';
import { compliance } from './engine/compliance.js';
import { consistencyAudit } from './engine/consistency.js';
import { addDays } from './engine/dates.js';
import { today as todayFor } from './now.js';

// The compliance view on the desk: twelve months of deadlines met, and what the open requests would do to that.
// Read as the user, like the desk.

const answered = (r) => !r.open && !!r.release;
const REUSABLE = new Set(['same', 'partial']);

export async function complianceFor(projectKey) {
  const config = await getConfig();
  const key = assertProjectKey(projectKey ?? config.projectKey);
  const corpus = await loadCorpus(key, config);
  const today = todayFor(config.timeZone);
  const rr = new Map();
  for (const g of corpus.rr) for (const m of g.members) rr.set(m.key, { lead: g.lead, size: g.size });
  const ready = new Map();
  for (const r of corpus.records) {
    if (!r.open) continue;
    const q = corpus.index.byKey.get(r.key);
    const [best] = q ? findMatches(corpus.index, q, { filter: answered, limit: 1 }) : [];
    if (best && REUSABLE.has(best.kind)) ready.set(r.key, { kind: best.kind, source: best.key });
  }
  return {
    projectKey: key,
    demo: corpus.records.some((x) => x.doc?.demo),
    consistency: consistencyAudit(corpus.records, { since: addDays(today, -365), index: corpus.index }),
    ...compliance(corpus.records, { today, closures: config.closures, ready: (k) => ready.get(k) ?? null, rrOf: (k) => rr.get(k) ?? null }),
  };
}

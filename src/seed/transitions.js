// Which workflow transition the demo loader takes to close a request. "Done" is a status category, not a status:
// service desk workflows also have Canceled, Declined and the like in it. Prefer a real resolution, and walk through
// an "in progress" status when the workflow has no direct path. (Same rule as the Flashback app's seeder.)

const GOOD = /resolv|done|clos|complet|fix|answer/i;
const BAD = /cancel|declin|reject|won.?t|duplicat|abandon|withdraw|invalid/i;
const name = (t) => `${t.name ?? ''} ${t.to?.name ?? ''}`;

/** @returns {{ transition, final: boolean } | null} final = it reaches a done status; else a step on the way */
export function pickDoneTransition(transitions = []) {
  const safe = transitions.filter((t) => !BAD.test(name(t)));
  const done = safe.filter((t) => t.to?.statusCategory?.key === 'done');
  const best = done.find((t) => GOOD.test(name(t))) ?? done[0];
  if (best) return { transition: best, final: true };
  const step = safe.find((t) => t.to?.statusCategory?.key === 'indeterminate');
  return step ? { transition: step, final: false } : null;
}

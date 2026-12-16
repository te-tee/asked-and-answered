import { runAsApp, runAsUser } from './data/http.js';
import { getRequest, assertIssueKey } from './service.js';
import { askedBefore } from './desk.js';

// The lozenge beside "Asked & Answered" in a request's right-hand context panel, so the officer sees on every
// request, without opening anything, whether it was asked before and how close the deadline is.
// Jira calls this when the issue view loads and when the panel is collapsed. There is no user in this call, so it
// reads as the app, and it only returns a short label (no other request's key or content).

/** Pick the one label that matters most for a request. Exported for tests. */
export function contextLozenge({ clock, asked, answered }) {
  if (answered) return { label: 'Answered', type: 'success' };
  if (clock?.state === 'overdue') return { label: 'Overdue', type: 'removed' };
  const best = asked?.matches?.[0];
  if (best?.release && best.kind === 'same') return { label: best.published?.url ? 'Already published' : 'Asked before', type: 'success' };
  if (best?.release && best.kind === 'partial') return { label: 'Partly asked before', type: 'new' };
  if (asked?.roundRobin) return { label: `Round-robin of ${asked.roundRobin.size}`, type: 'inprogress' };
  if (clock?.state === 'paused') return { label: 'Clock stopped', type: 'default' };
  if (clock?.state === 'due-today') return { label: 'Due today', type: 'removed' };
  if (typeof clock?.daysLeft === 'number') return { label: `${clock.daysLeft} working days left`, type: clock.daysLeft <= 3 ? 'moved' : 'default' };
  return null;
}

export async function contextStatus(payload) {
  try {
    runAsApp();
    const key = assertIssueKey(payload?.extension?.issue?.key);
    const req = await getRequest(key);
    const answered = !!req.issue.doc?.release;
    const asked = answered ? null : await askedBefore(key).catch(() => null);
    const lozenge = contextLozenge({ clock: req.clock, asked, answered });
    return lozenge ? { status: { type: 'lozenge', value: lozenge } } : {};
  } catch (e) {
    console.warn('context status', e.message);
    return {};
  } finally {
    runAsUser();
  }
}

import { desk } from './desk.js';
import { draftFrom, sendAnswer } from './answer.js';
import { getRequest } from './service.js';
import { privacyCheck } from './privacy.js';
import { describe } from './engine/privacy.js';

// Every open request an earlier answer covers, drafted at once and saved as internal notes after the officer's yes.
// Shared by the desk's "Draft all" and the Records Officer's ready-drafts / save-ready-drafts.

export const REUSABLE = ['same', 'partial'];
export const MAX_BATCH = 10;

const hasDraftNote = (doc) => (doc?.log ?? []).some((l) => l.what === 'draft-note');

/** Open requests an earlier answer covers, a round-robin once at its lead, soonest deadline first; paused ones wait. */
export async function readyRequests(projectKey) {
  const d = await desk(projectKey);
  return d.open.filter((o) => o.best && REUSABLE.includes(o.best.kind) && (!o.roundRobin || o.roundRobin.isLead) && o.clock.state !== 'paused');
}

/** What "Draft all" would save: each draft with what the privacy check found in it. Saves nothing. */
export async function readyPreview(projectKey, { limit = MAX_BATCH } = {}) {
  const ready = (await readyRequests(projectKey)).slice(0, limit);
  const items = await Promise.all(
    ready.map(async (o) => {
      const { draft } = await draftFrom(o.key, o.best.key);
      const { issue } = await getRequest(o.key);
      const pv = await privacyCheck(o.key, { letter: draft.body }).catch(() => null);
      const found = pv?.findings.letter ?? [];
      return {
        key: o.key,
        title: o.title,
        from: o.best.key,
        roundRobin: o.roundRobin ? o.roundRobin.size : null,
        needsEdit: !!draft.needsEdit,
        drafted: hasDraftNote(issue.doc),
        privacy: found.length ? describe(found) : null,
        // false when only the patterns ran (no Forge LLMs): names have no pattern, so the draft isn't shown as clean
        namesChecked: !!pv?.ai,
      };
    }),
  );
  return { items };
}

/** Save the draft from the earlier answer as an internal note on each key; skip what isn't ready or already drafted. */
export async function saveReadyDrafts(keys, account, projectKey) {
  const ready = new Map((await readyRequests(projectKey)).map((o) => [o.key, o]));
  const saved = [];
  const skipped = [];
  for (const key of keys.slice(0, MAX_BATCH)) {
    const o = ready.get(key);
    if (!o) {
      skipped.push({ issueKey: key, why: 'No earlier answer covers it, or it is paused, answered, or not the lead of its round-robin.' });
      continue;
    }
    const { issue } = await getRequest(key);
    if (hasDraftNote(issue.doc)) {
      skipped.push({ issueKey: key, why: 'It already has a draft note.' });
      continue;
    }
    const { draft } = await draftFrom(key, o.best.key);
    await sendAnswer(key, { mode: 'note', body: draft.body, sourceKey: o.best.key }, account);
    saved.push({ issueKey: key, from: o.best.key, needsEdit: !!draft.needsEdit });
  }
  return { saved, skipped };
}

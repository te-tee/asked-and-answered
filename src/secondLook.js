import { getConfig } from './store.js';
import { assertIssueKey, loadIssue } from './service.js';
import { loadCorpus } from './corpus.js';
import { findMatches, prepare } from './engine/matcher.js';
import { findWithSecondLook, reusableKind } from './engine/secondlook.js';
import { yearsIn } from './engine/text.js';
import { officerSaid } from './engine/request.js';
import { officialTerms, checkMatch } from './ai.js';

// The officer's second look with Claude, for a request the matcher and its table of everyday words found nothing for.
// Claude only suggests words to search with, the same matcher searches, and Claude's match check has to agree before
// anything is shown. Never on the portal: the public's typing doesn't reach a model.

/** The best reusable answer for any of the terms, asked for the same years as the request. */
function searchTerms(issue, corpus, terms, filter) {
  const years = yearsIn(`${issue.summary} ${issue.text}`).join(', ');
  const hits = terms.flatMap((term) => {
    const q = prepare({ key: issue.key, title: `${term} ${years}`.trim(), text: '' });
    return findMatches(corpus.index, q, { filter, limit: 3 }).filter(reusableKind).map((m) => ({ ...m, secondLook: [{ said: issue.summary, official: term }] }));
  });
  return hits.sort((a, b) => (a.kind === 'partial') - (b.kind === 'partial') || b.score - a.score)[0] ?? null;
}

/** { available, terms, model, match: { key, title, kind, answeredAt, term } | null, searched } */
export async function aiSecondLook(issueKey) {
  const config = await getConfig();
  const issue = await loadIssue(assertIssueKey(issueKey), config);
  const corpus = await loadCorpus(issue.projectKey, config);
  const q = corpus.index.byKey.get(issue.key);
  const usable = (d) => !d.open && !!d.release && !(q?.group && d.group === q.group) && officerSaid(issue.doc, d.key) !== false;
  if (!q || findWithSecondLook(corpus.index, q, { filter: usable, limit: 1 }).some(reusableKind)) return { available: false };
  const said = await officialTerms(issue);
  if (!said?.terms.length) return { available: false };
  const m = searchTerms(issue, corpus, said.terms, usable);
  const check = m && (await checkMatch(issue.key, m.key));
  const agreed = check?.available && check.verdict !== 'different';
  return {
    available: true,
    terms: said.terms,
    model: said.model,
    searched: corpus.records.length,
    match: agreed ? { key: m.key, title: m.title, kind: m.kind, answeredAt: m.release?.answeredAt ?? null, term: m.secondLook[0].official } : null,
  };
}

/** The match the second look found, for the draft: only from terms already stored, so drafting never waits on it. */
export async function cachedAiMatch(issue, corpus, sourceKey) {
  const said = await officialTerms(issue, { cachedOnly: true });
  return said ? searchTerms(issue, corpus, said.terms, (d) => d.key === sourceKey) : null;
}

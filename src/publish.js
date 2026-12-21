import { confluence, route } from './data/http.js';
import { getConfig, writeRequestProp } from './store.js';
import { assertIssueKey, loadIssue } from './service.js';
import { loadCorpus } from './corpus.js';
import { disclosurePage } from './engine/disclosure.js';
import { acceptFindings, describe, findPersonal, mergeFindings, redact } from './engine/privacy.js';
import { aiPersonal } from './ai.js';
import { reveal, shownText } from './engine/receipt.js';
import { receiptFor } from './receipts.js';

// Publishing an answer to the disclosure log: one Confluence page per answer in the team's disclosure log space. Once a
// request's answer is published, "Asked before" points later requests at the page, and the portal shows it to people
// before they ask (when the space is linked to the service project as a knowledge base, JSM search shows it too).

const user = (m) => Object.assign(new Error(m), { user: true });

/** The numeric id of a space (v2 pages need it). Creates the space when asked to and it doesn't exist yet. */
export async function spaceIdOf(spaceKey, { create = null } = {}) {
  const found = (await confluence.get(route`/wiki/api/v2/spaces?keys=${spaceKey}`)).results?.[0];
  if (found) return String(found.id);
  if (!create) throw user(`The disclosure log space ${spaceKey} doesn't exist, or you can't see it.`);
  await confluence.post(route`/wiki/rest/api/space`, { key: spaceKey, name: create.name, description: { plain: { value: create.description ?? '', representation: 'plain' } } });
  const made = (await confluence.get(route`/wiki/api/v2/spaces?keys=${spaceKey}`)).results?.[0];
  if (!made) throw new Error(`Space ${spaceKey} was created but can't be found yet`);
  return String(made.id);
}

async function askedTimes(issue, config) {
  try {
    const corpus = await loadCorpus(issue.projectKey, config);
    return corpus.clusters.find((c) => c.keys.includes(issue.key))?.count ?? 1;
  } catch {
    return 1;
  }
}

/**
 * Personal details in what the page would show (the request's title and what was released). Nobody is allowed here:
 * not even the requester, who is never named on the disclosure log. Preview asks the AI too; publishing removes what
 * the preview showed (sent back by the officer's browser, and only where it's really in the text) plus the patterns.
 */
async function pagePrivacy(issue, config, { remove = null } = {}) {
  const allow = [config.orgName].filter(Boolean);
  const text = [issue.summary, issue.doc.release?.summary ?? ''].join('\n');
  const items = remove ?? (await aiPersonal(text, allow))?.items ?? [];
  return mergeFindings(findPersonal(text, { allow }), acceptFindings(text, items, { allow }));
}

const withoutPersonal = (issue, findings) =>
  findings.length
    ? { ...issue, summary: redact(issue.summary, findings), doc: { ...issue.doc, release: issue.doc.release && { ...issue.doc.release, summary: issue.doc.release.summary && redact(issue.doc.release.summary, findings) } } }
    : issue;

/**
 * The receipt the page shows, and the page's "what we released" read back from it, so the words on the page are
 * exactly what anyone rebuilding the fingerprint sees. Only a receipt for the summary as it stands now counts.
 */
function pageReceipt(issue, findings) {
  const full = issue.doc.receipt;
  const summary = issue.doc.release?.summary ?? '';
  if (!full?.leaves || full.leaves.map((l) => l.text).join('') !== summary) return null;
  const shown = reveal(full, findings.filter((f) => summary.includes(f.text)));
  return { ...shown, when: full.when ?? 'sent', ...(full.log ? { log: full.log } : {}) };
}

const withReceipt = (issue, receipt) => (receipt ? { ...issue, doc: { ...issue.doc, release: { ...issue.doc.release, summary: shownText(receipt) } } } : issue);

function pageFor(issue, config, asked, receipt = null) {
  return disclosurePage({
    key: issue.key,
    title: issue.summary,
    received: issue.doc.received,
    law: issue.doc.law,
    release: issue.doc.release,
    asked,
    orgName: config.orgName,
    note: issue.doc.demo ? issue.doc.note : null,
    receipt,
  });
}

function checkPublishable(issue) {
  if (!issue.doc.release) throw user(`${issue.key} has no recorded answer yet. Record what was released first.`);
  if (['refused', 'not-held'].includes(issue.doc.release.outcome)) throw user(`${issue.key} was ${issue.doc.release.outcome === 'refused' ? 'refused' : 'answered as not held'}, so there's nothing to publish.`);
}

/** What the page will say, for the officer to check before publishing. Read-only. */
export async function publishPreview(sourceKey) {
  const config = await getConfig();
  const issue = await loadIssue(assertIssueKey(sourceKey), config);
  checkPublishable(issue);
  const findings = issue.doc.published ? [] : await pagePrivacy(issue, config);
  const receipt = pageReceipt(issue, findings);
  const page = pageFor(withReceipt(withoutPersonal(issue, findings), receipt), config, await askedTimes(issue, config), receipt);
  if (!receipt && issue.doc.release?.summary && !issue.doc.published) page.preview.push('Proof of release: this answer was sent before replies were fingerprinted, so its fingerprint goes into the release log when you publish.');
  return {
    key: issue.key,
    spaceKey: config.spaceKey,
    title: page.title,
    preview: page.preview,
    published: issue.doc.published,
    privacy: { findings: findings.map(({ kind, label, text, why, by }) => ({ kind, label, text, why, by })), removed: describe(findings) },
    receipt: receipt ? { root: receipt.root, pieces: receipt.pieces, removed: receipt.leaves.filter((l) => l.removed).length, log: receipt.log?.n ?? null, when: receipt.when } : issue.doc.release?.summary ? { pending: true } : null,
  };
}

/**
 * Create the page and mark the request as published. Idempotent: an answer already published returns its page.
 * @param opts.spaceId  known space id (the demo loader passes it); otherwise looked up from config.spaceKey
 * @param opts.at       publish date to record (the demo loader backdates)
 */
export async function publishAnswer(sourceKey, account, opts = {}) {
  const config = opts.config ?? (await getConfig());
  const issue = await loadIssue(assertIssueKey(sourceKey), config);
  if (issue.doc.published?.url) return { key: issue.key, published: issue.doc.published, already: true };
  checkPublishable(issue);
  const spaceKey = opts.spaceKey ?? config.spaceKey;
  if (!spaceKey) throw user('No disclosure log space is set. Add its key on the Asked & Answered settings page.');
  const spaceId = opts.spaceId ?? (await spaceIdOf(spaceKey));
  const findings = await pagePrivacy(issue, config, { remove: Array.isArray(opts.remove) ? opts.remove : [] });
  // an answer sent before receipts existed (or loaded by the demo) gets its fingerprint logged now, and says so
  let full = issue.doc.receipt ?? null;
  if (!full && issue.doc.release?.summary) full = await receiptFor({ key: issue.key, text: issue.doc.release.summary, answeredAt: issue.doc.release.answeredAt ?? null, at: opts.at ?? new Date().toISOString().slice(0, 10), config, when: 'published', findings });
  const withFull = full ? { ...issue, doc: { ...issue.doc, receipt: full } } : issue;
  const receipt = pageReceipt(withFull, findings);
  const page = pageFor(withReceipt(withoutPersonal(withFull, findings), receipt), config, opts.asked ?? (await askedTimes(issue, config)), receipt);
  const body = { representation: 'storage', value: page.storage };
  let created;
  try {
    created = await confluence.post(route`/wiki/api/v2/pages`, { spaceId, status: 'current', title: page.title, body });
  } catch (e) {
    if (e.status !== 400 || !/title/i.test(e.message)) throw e;
    created = await confluence.post(route`/wiki/api/v2/pages`, { spaceId, status: 'current', title: `${page.title} (${new Date().toISOString().slice(0, 10)})`, body });
  }
  await confluence.post(route`/wiki/rest/api/content/${created.id}/label`, page.labels.map((name) => ({ prefix: 'global', name }))).catch((e) => console.warn('labels not added', e.message));
  const url = created._links?.base && created._links?.webui ? `${created._links.base}${created._links.webui}` : created._links?.webui ?? null;
  const published = { url, pageId: String(created.id), title: created.title ?? page.title, spaceKey, at: opts.at ?? new Date().toISOString().slice(0, 10), by: account ?? null, ...(findings.length ? { removed: findings.length } : {}), ...(receipt ? { receipt: { root: receipt.root, log: receipt.log?.n ?? null, page: receipt } } : {}) };
  const doc = { ...withFull.doc, published, pub: 1, log: [...(issue.doc.log ?? []), { what: 'published', at: opts.at ?? new Date().toISOString(), by: account ?? null, pageId: published.pageId }] };
  await writeRequestProp(issue.key, doc);
  return { key: issue.key, published };
}

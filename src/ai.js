import { jiraApp, route } from './data/http.js';
import { getConfig } from './store.js';
import { assertIssueKey, loadIssue } from './service.js';
import { CHECK_SYSTEM, POLISH_SYSTEM, PRIVACY_SYSTEM, TERMS_SYSTEM, TITLE_SYSTEM, checkPolish, checkPrompt, fingerprint, parseCheck, parsePrivacy, parseTerms, parseTitleCheck, pickModel, polishPrompt, privacyPrompt, termsPrompt, titlePrompt } from './engine/ai.js';

// Claude through Forge LLMs: the model runs on Atlassian's platform, so request text never leaves it, and the app
// still qualifies for Runs on Atlassian. Everything here degrades to "no AI": the app works the same without it.
//
// The main jobs:
//   checkMatch   reads a new request and an earlier answer, lists what the new request asks for and ticks what the
//                earlier answer covers. Cached on the issue (aa.ai) until either request or the answer changes.
//   officialTerms the subject in the words a council files under, for the second look (src/secondLook.js).
//   polishLetter rewrites a draft letter in plain English and is only accepted if every fact survives (engine/ai.js).

const AI_PROP = 'aa.ai';
let impl = null; // tests and the sandbox put a stand-in here
let cached = null; // { at, model, error }
const TTL = 5 * 60 * 1000;

export const __setLlmForTests = (x) => {
  impl = x;
  cached = null;
};

async function llm() {
  if (impl) return impl;
  return import('@forge/llm');
}

const textOf = (res) => (res?.choices?.[0]?.message?.content ?? []).map((c) => (typeof c === 'string' ? c : c?.text ?? '')).join('') || (typeof res?.choices?.[0]?.message?.content === 'string' ? res.choices[0].message.content : '');

/** Whether the model can be used right now, and which one. Never throws. */
export async function aiStatus({ fresh = false } = {}) {
  const config = await getConfig();
  if (config.aiEnabled === false) return { available: false, enabled: false, reason: 'Turned off in settings' };
  if (!fresh && cached && Date.now() - cached.at < TTL) return { available: !!cached.model, enabled: true, model: cached.model, reason: cached.error };
  try {
    const { list } = await llm();
    const model = pickModel((await list())?.models ?? []);
    cached = { at: Date.now(), model, error: model ? undefined : 'No model is available' };
  } catch (e) {
    console.warn('Forge LLMs not available:', e?.message ?? e);
    cached = { at: Date.now(), model: null, error: 'Not available on this site yet' };
  }
  return { available: !!cached.model, enabled: true, model: cached.model, reason: cached.error };
}

async function ask(system, user, { max = 700 } = {}) {
  const status = await aiStatus();
  if (!status.available) return null;
  const { chat } = await llm();
  const res = await chat({
    model: status.model,
    messages: [
      { role: 'system', content: [{ type: 'text', text: system }] },
      { role: 'user', content: [{ type: 'text', text: user }] },
    ],
    temperature: 0,
    max_completion_tokens: max,
  });
  if (res?.usage) console.log('llm usage', status.model, JSON.stringify(res.usage));
  return { text: textOf(res), model: status.model };
}

async function readAi(issueKey) {
  try {
    return (await jiraApp.get(route`/rest/api/3/issue/${issueKey}/properties/${AI_PROP}`))?.value ?? {};
  } catch (e) {
    if (e?.status === 404) return {};
    throw e;
  }
}

/**
 * Check an earlier answer against a new request. Returns
 * { available, verdict, reason, asks: [{ text, covered }], model, cached } or { available: false, reason }.
 */
export async function checkMatch(issueKey, sourceKey) {
  const config = await getConfig();
  // asUser reads first: the officer has to be able to see both requests
  const issue = await loadIssue(assertIssueKey(issueKey), config);
  const source = await loadIssue(assertIssueKey(sourceKey), config);
  if (!source.doc.release) return { available: false, reason: `${source.key} has no recorded answer to check against` };
  // the instructions are part of the key, so changing them re-checks instead of showing an answer to the old rules
  const fp = fingerprint(CHECK_SYSTEM, issue.summary, issue.text, source.summary, source.text, source.doc.release);
  const store = await readAi(issue.key);
  const hit = store.checks?.[source.key];
  if (hit?.fp === fp && hit.result) return { available: true, ...hit.result, model: hit.model, cached: true };

  const status = await aiStatus();
  if (!status.available) return { available: false, reason: status.reason };
  let out = null;
  try {
    for (let attempt = 0; attempt < 2 && !out; attempt++) {
      const r = await ask(CHECK_SYSTEM, checkPrompt(issue, { summary: source.summary, text: source.text, release: source.doc.release }));
      out = r && parseCheck(r.text);
    }
  } catch (e) {
    console.warn('AI check failed:', e?.message ?? e);
    return { available: false, reason: 'The AI check did not answer this time' };
  }
  if (!out) return { available: false, reason: 'The AI check did not answer this time' };
  const checks = { ...(store.checks ?? {}), [source.key]: { fp, model: status.model, at: new Date().toISOString(), result: out } };
  // keep the newest few: a request is rarely compared with more than a handful of earlier answers
  const keep = Object.fromEntries(Object.entries(checks).sort((a, b) => (a[1].at < b[1].at ? 1 : -1)).slice(0, 6));
  await jiraApp.put(route`/rest/api/3/issue/${issue.key}/properties/${AI_PROP}`, { ...store, checks: keep });
  return { available: true, ...out, model: status.model, cached: false };
}

/**
 * The stored AI check for this pair, if it is still current. Never calls the model, so a batch of drafts stays fast;
 * the request panel runs the check itself (checkMatch) when it opens.
 */
export async function cachedCheck(issue, source) {
  if (!source?.doc?.release) return null;
  const fp = fingerprint(CHECK_SYSTEM, issue.summary, issue.text, source.summary, source.text, source.doc.release);
  const hit = (await readAi(issue.key).catch(() => ({}))).checks?.[source.key];
  return hit?.fp === fp && hit.result ? { available: true, ...hit.result, model: hit.model, cached: true } : null;
}

/**
 * The words a council would file this request under, cached on the issue. Only words come back: the matcher searches
 * with them, and nothing is shown unless a match check on the answer it finds agrees.
 */
export async function officialTerms(issue, { cachedOnly = false } = {}) {
  const fp = fingerprint(TERMS_SYSTEM, issue.summary, issue.text);
  const hit = (await readAi(issue.key).catch(() => ({}))).terms;
  if (hit?.fp === fp) return { terms: hit.terms, model: hit.model };
  if (cachedOnly || !(await aiStatus()).available) return null;
  try {
    const r = await ask(TERMS_SYSTEM, termsPrompt(issue), { max: 200 });
    const terms = r && parseTerms(r.text);
    if (!terms) return null;
    // re-read just before writing, so a check stored meanwhile is kept
    await jiraApp.put(route`/rest/api/3/issue/${issue.key}/properties/${AI_PROP}`, { ...(await readAi(issue.key)), terms: { fp, model: r.model, terms } });
    return { terms, model: r.model };
  } catch (e) {
    console.warn('AI second look failed:', e?.message ?? e);
    return null;
  }
}

/**
 * The app's own match check on two titles alone, for re-checking the published proof samples. Returns
 * { verdict, reason, model } or null when the model is unavailable or gave no usable answer.
 */
/** Settings > Check the proof with Claude: one published pair, judged from its titles and dates alone. */
export async function checkTitles(pair) {
  const status = await aiStatus();
  if (!status.available) return null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await ask(TITLE_SYSTEM, titlePrompt(pair), { max: 200 });
    const out = r && parseTitleCheck(r.text);
    if (out) return { ...out, model: status.model };
  }
  return null;
}

/** Rewrite a letter in plain English. Returns { ok, letter, model } or { ok: false, reason }. */
export async function polishLetter(issueKey, letter) {
  const config = await getConfig();
  await loadIssue(assertIssueKey(issueKey), config); // the officer can see the request this letter answers
  const text = String(letter ?? '');
  if (text.trim().length < 20) return { ok: false, reason: 'Write a little more of the letter first' };
  const status = await aiStatus();
  if (!status.available) return { ok: false, reason: status.reason };
  try {
    const r = await ask(POLISH_SYSTEM, polishPrompt(text), { max: 1800 });
    const checked = r && checkPolish(text, r.text);
    if (!checked) return { ok: false, reason: 'The AI did not answer this time' };
    if (!checked.ok) {
      const why = checked.missing?.length ? `it dropped ${checked.missing.slice(0, 3).join(', ')}` : checked.added?.length ? `it added ${checked.added.slice(0, 3).join(', ')}` : 'it changed the letter too much';
      return { ok: false, reason: `Kept your letter: the rewrite was not used because ${why}.` };
    }
    return { ok: true, letter: checked.letter, model: status.model };
  } catch (e) {
    console.warn('AI polish failed:', e?.message ?? e);
    return { ok: false, reason: 'The AI did not answer this time' };
  }
}

/** Personal details the AI finds in text (names and anything without a fixed shape). null when AI isn't available. */
export async function aiPersonal(text, allow = []) {
  const status = await aiStatus();
  if (!status.available || String(text ?? '').trim().length < 20) return null;
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const r = await ask(PRIVACY_SYSTEM, privacyPrompt(text, allow), { max: 900 });
      const items = r && parsePrivacy(r.text);
      if (items) return { items, model: status.model };
    }
  } catch (e) {
    console.warn('AI privacy check failed:', e?.message ?? e);
  }
  return null;
}

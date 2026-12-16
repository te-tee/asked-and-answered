import { getConfig } from './store.js';
import { assertIssueKey, loadIssue } from './service.js';
import { aiPersonal } from './ai.js';
import { acceptFindings, findPersonal, mergeFindings } from './engine/privacy.js';

/** Who may be named: the requester (in their own reply) and the organisation. */
export function allowFor(issue, config) {
  const r = issue?.doc?.requester ?? {};
  return [r.name, r.email, r.org, config?.orgName].filter(Boolean);
}

/**
 * Personal details in the texts about to leave the team (a letter, the summary for the record), found by the patterns
 * and, when available, the AI. Read-only: the officer decides what to remove.
 * @param texts  { letter, summary, … } at most 4 strings
 */
export async function privacyCheck(issueKey, texts, { requesterAllowed = true } = {}) {
  const config = await getConfig();
  const issue = await loadIssue(assertIssueKey(issueKey), config);
  const allow = requesterAllowed ? allowFor(issue, config) : [config.orgName].filter(Boolean);
  const entries = Object.entries(texts ?? {})
    .filter(([, v]) => typeof v === 'string' && v.trim())
    .slice(0, 4)
    .map(([k, v]) => [k, v.slice(0, 12000)]);
  const ai = entries.length ? await aiPersonal(entries.map(([, v]) => v).join('\n\n'), allow) : null;
  const findings = {};
  for (const [k, v] of entries) findings[k] = mergeFindings(findPersonal(v, { allow }), ai ? acceptFindings(v, ai.items, { allow }) : []);
  return { findings, ai: !!ai, model: ai?.model ?? null };
}

/**
 * The same check on one piece of text, for the Records Officer and MCP clients ("check this letter before I send it").
 * With a request key the requester may be named (it's their own letter); without one, only the organisation.
 */
export async function privacyCheckText(text, { issueKey = null } = {}) {
  const t = String(text ?? '').slice(0, 12000);
  if (issueKey) {
    const r = await privacyCheck(issueKey, { text: t });
    return { findings: r.findings.text ?? [], ai: r.ai, model: r.model };
  }
  const config = await getConfig();
  const allow = [config.orgName].filter(Boolean);
  const ai = t.trim() ? await aiPersonal(t, allow) : null;
  return { findings: mergeFindings(findPersonal(t, { allow }), ai ? acceptFindings(t, ai.items, { allow }) : []), ai: !!ai, model: ai?.model ?? null };
}

import { findPersonal } from './engine/privacy.js';
import { makeReceipt } from './engine/receipt.js';
import { appendRelease } from './releaseLog.js';

// Making a release receipt and logging it: when an answer is sent (the requester's reply carries the fingerprint),
// or, for an answer recorded before receipts existed, when it is published.

/**
 * @param when      'sent' or 'published': when the fingerprint went into the log, which the page says
 * @param findings  more personal details to cut out as pieces of their own (the AI's, at publishing)
 * @returns the full receipt with its log entry, or null when there is nothing released in words to fingerprint
 */
export async function receiptFor({ key, text, answeredAt, at, config, when, findings = [] }) {
  const words = String(text ?? '').trim();
  if (!words) return null;
  const full = makeReceipt({ key, answeredAt, text: words, findings: [...findPersonal(words, { allow: [config?.orgName].filter(Boolean) }), ...findings.filter((f) => words.includes(f.text))] });
  let entry = null;
  try {
    entry = await appendRelease({ key, root: full.root, at });
  } catch (e) {
    console.warn('release log not updated', key, e.message);
  }
  return { ...full, when, log: entry && { n: entry.n, at: entry.at, prev: entry.prev, head: entry.head } };
}

/** The line added to the requester's reply. */
export const receiptLine = (r) =>
  r?.log
    ? `Fingerprint of what we released: ${r.root} (release log entry ${r.log.n}). If we publish this answer, the page carries the same fingerprint, so you can check it matches what we sent you.`
    : '';

import { requestJira } from '@forge/bridge';
import { checkFile } from '@engine/filecheck.js';

// Files for the reply. Each is read here, in the officer's browser, before it is uploaded anywhere. Only a file the
// check read and didn't stop can be uploaded, and the server refuses the letter if one isn't marked so.

async function hashOf(bytes) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...d].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** Read and check a File (or Blob with a name). */
export async function readFile(file, name = file.name, allow = []) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const report = await checkFile(name, bytes, { allow });
  return { id: `${name}-${Math.random().toString(36).slice(2)}`, name, bytes, sha256: await hashOf(bytes), report };
}

/** The visible cells of a workbook as CSV files, each checked like any other file. */
export const cleanCopies = (item, allow) =>
  Promise.all(item.report.clean.map((c) => readFile(new Blob([`\ufeff${c.text}`], { type: 'text/csv' }), c.name, allow).then((x) => ({ ...x, from: item.name }))));

async function ask(path, opts, what) {
  const res = await requestJira(path, opts);
  if (res.ok) return res.status === 204 ? null : res.json();
  throw Object.assign(new Error(what), { user: true, status: res.status });
}

/**
 * Upload the files for one request, ready for the letter. On a portal request they wait on the service desk and go out
 * with the letter, in one comment; on any other work item they are attached to it.
 */
export async function uploadFiles(issueKey, items) {
  if (!items.length) return [];
  if (items.some((x) => x.report.blocked)) throw Object.assign(new Error('A file has something hidden in it. Take it out before you send.'), { user: true });
  const key = encodeURIComponent(issueKey);
  const request = await requestJira(`/rest/servicedeskapi/request/${key}`, { headers: { Accept: 'application/json' } });
  const desk = request.ok ? (await request.json()).serviceDeskId : null;
  if (!request.ok && ![400, 404].includes(request.status)) throw Object.assign(new Error('Jira didn’t say where to put the files. Nothing was sent. Try again.'), { user: true });
  const out = [];
  for (const x of items) {
    const f = new FormData();
    f.append('file', new File([x.bytes], x.name, { type: 'application/octet-stream' }));
    const failed = `Jira didn’t accept ${x.name}, so nothing was sent. Attachments may be switched off for this project.`;
    const headers = { Accept: 'application/json', 'X-Atlassian-Token': 'no-check', 'X-ExperimentalApi': 'opt-in' };
    const r = await ask(desk ? `/rest/servicedeskapi/servicedesk/${encodeURIComponent(desk)}/attachTemporaryFile` : `/rest/api/3/issue/${key}/attachments`, { method: 'POST', headers, body: f }, failed);
    const temp = desk ? r?.temporaryAttachments?.[0]?.temporaryAttachmentId : null;
    if (desk && !temp) throw Object.assign(new Error(failed), { user: true });
    out.push({ name: x.name, sha256: x.sha256, blocked: x.report.blocked, temp });
  }
  return out;
}

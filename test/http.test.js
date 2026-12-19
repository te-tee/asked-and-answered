import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { jira, __setForgeForTests, __setPauseForTests, runAsUser } from '../src/data/http.js';

const squid = '<!DOCTYPE html PUBLIC "-//W3C//DTD HTML 4.01//EN"><html><head><title>ERROR: The requested URL could not be retrieved</title></head><body>…</body></html>';
const res = (status, body) => ({ status, ok: status < 300, text: async () => body });
function site(replies) {
  const seen = [];
  const requestJira = async (r, opts = {}) => {
    seen.push(opts.method ?? 'GET');
    return replies.shift() ?? res(200, '{"ok":true}');
  };
  __setForgeForTests({ asUser: () => ({ requestJira }), asApp: () => ({ requestJira }) });
  return seen;
}
__setPauseForTests(async () => {});
runAsUser();
after(() => {
  __setForgeForTests(null);
  __setPauseForTests(null);
});

test('a brief 503 from a proxy is tried again for a read (seen live while loading the demo)', async () => {
  const seen = site([res(503, squid)]);
  assert.deepEqual(await jira.get('/rest/api/3/issue/FOI-9'), { ok: true });
  assert.equal(seen.length, 2);
});

test('a create is never repeated, and an HTML error page is shown as its title, not markup', async () => {
  const seen = site([res(503, squid)]);
  await assert.rejects(jira.post('/rest/api/3/issue', {}), (e) => {
    assert.doesNotMatch(e.message, /<|DOCTYPE/);
    assert.match(e.message, /could not be retrieved .*try again/);
    return true;
  });
  assert.equal(seen.length, 1);
});

test('three outages in a row give up with a readable error', async () => {
  const seen = site([res(503, squid), res(502, squid), res(504, squid)]);
  await assert.rejects(jira.get('/x'), /failed \(504\)/);
  assert.equal(seen.length, 3);
});

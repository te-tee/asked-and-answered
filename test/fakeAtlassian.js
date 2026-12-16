// An in-memory Jira + Confluence that answers the REST calls Asked & Answered makes, so the backend (service, seeder,
// publishing, Rovo tools, portal) can be tested end to end without a site. Only the routes the app uses exist; any
// other call fails loudly so a new call can't slip through untested.
import { __setForgeForTests } from '../src/data/http.js';

const res = (status, body) => ({
  status,
  ok: status >= 200 && status < 300,
  text: async () => (body === undefined || body === null ? '' : JSON.stringify(body)),
  json: async () => body,
});

const pathOf = (r) => (typeof r === 'string' ? r : r?.value ?? String(r));

export function fakeAtlassian({ accountId = 'acc-officer', displayName = 'Rita Officer', browse = () => true, editable = () => true } = {}) {
  const db = {
    issues: new Map(), // key -> { id, key, fields, properties: {}, comments: [] }
    appProps: new Map(),
    projects: new Map(), // key -> { id, key, name, projectTypeKey }
    pages: new Map(), // id -> { id, title, spaceId, body, labels: [], version }
    spaces: new Map(), // key -> { id, key, name }
    calls: [],
    nextId: 10000,
  };
  const me = { accountId, displayName };

  function addIssue({ key, summary, description = '', created, status = 'Open', statusCategory = 'new', resolutiondate = null, duedate = null, properties = {}, project }) {
    const id = String(db.nextId++);
    const projectKey = project ?? key.split('-')[0];
    const issue = {
      id,
      key,
      fields: {
        summary,
        description: description ? { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: description }] }] } : null,
        created: created ?? new Date().toISOString(),
        status: { name: status, statusCategory: { key: statusCategory } },
        duedate,
        resolutiondate,
        project: { key: projectKey },
        reporter: { displayName: 'Requester' },
        assignee: null,
      },
      properties: { ...properties },
      comments: [],
    };
    db.issues.set(key, issue);
    return issue;
  }

  const notFound = () => res(404, { errorMessages: ['Not found'] });
  const forbidden = () => res(403, { errorMessages: ['Forbidden'] });

  function jira(asUser) {
    return async (r, opts = {}) => {
      const method = opts.method ?? 'GET';
      const full = pathOf(r);
      const [path, qs = ''] = full.split('?');
      const q = new URLSearchParams(qs);
      const body = opts.body ? JSON.parse(opts.body) : undefined;
      db.calls.push({ method, path: full, asUser, body });
      let m;
      const issueOf = (k) => {
        const i = db.issues.get(k) ?? [...db.issues.values()].find((x) => x.id === k);
        if (!i) return null;
        if (asUser && !browse(i.key)) return 'forbidden';
        return i;
      };
      // app properties
      if ((m = path.match(/^\/rest\/forge\/1\/app\/properties\/([^/]+)$/))) {
        if (method === 'GET') return db.appProps.has(m[1]) ? res(200, { key: m[1], value: db.appProps.get(m[1]) }) : notFound();
        if (method === 'PUT') {
          db.appProps.set(m[1], body);
          return res(200, {});
        }
      }
      // issue properties
      if ((m = path.match(/^\/rest\/api\/3\/issue\/([^/]+)\/properties\/([^/]+)$/))) {
        const i = issueOf(decodeURIComponent(m[1]));
        if (!i) return notFound();
        if (i === 'forbidden') return forbidden();
        const k = decodeURIComponent(m[2]);
        if (method === 'GET') return k in i.properties ? res(200, { key: k, value: i.properties[k] }) : notFound();
        if (method === 'PUT') {
          i.properties[k] = body;
          return res(200, {});
        }
        if (method === 'DELETE') {
          delete i.properties[k];
          return res(204);
        }
      }
      // comments
      if ((m = path.match(/^\/rest\/api\/3\/issue\/([^/]+)\/comment$/))) {
        const i = issueOf(decodeURIComponent(m[1]));
        if (!i) return notFound();
        if (i === 'forbidden') return forbidden();
        if (method === 'POST') {
          const c = { id: String(db.nextId++), body: body.body, properties: body.properties ?? [], author: me, asUser };
          i.comments.push(c);
          return res(201, c);
        }
        if (method === 'GET') return res(200, { comments: i.comments, total: i.comments.length });
      }
      // issue links
      if (path === '/rest/api/3/issueLink' && method === 'POST') {
        db.links = db.links ?? [];
        db.links.push(body);
        return res(201);
      }
      // one issue
      if ((m = path.match(/^\/rest\/api\/3\/issue\/([^/]+)$/))) {
        const i = issueOf(decodeURIComponent(m[1]));
        if (!i) return notFound();
        if (i === 'forbidden') return forbidden();
        if (method === 'GET') {
          const props = (q.get('properties') ?? '').split(',').filter(Boolean);
          return res(200, { id: i.id, key: i.key, fields: i.fields, properties: Object.fromEntries(props.filter((p) => p in i.properties).map((p) => [p, i.properties[p]])) });
        }
        if (method === 'PUT') {
          if (asUser && !editable(i.key)) return forbidden();
          Object.assign(i.fields, body.fields ?? {});
          return res(204);
        }
      }
      // search
      if (path === '/rest/api/3/search/jql' && method === 'GET') {
        const jql = q.get('jql') ?? '';
        const props = (q.get('properties') ?? '').split(',').filter(Boolean);
        const pm = jql.match(/project\s*=\s*"?([A-Z0-9_]+)"?/);
        let list = [...db.issues.values()].filter((i) => !pm || i.fields.project.key === pm[1]);
        if (/issue\.property\[aa\.request\]\.pub\s*=\s*1/.test(jql)) list = list.filter((i) => i.properties['aa.request']?.pub === 1);
        if (/statusCategory\s*!=\s*Done/i.test(jql)) list = list.filter((i) => i.fields.status.statusCategory.key !== 'done');
        if (asUser) list = list.filter((i) => browse(i.key));
        list.sort((a, b) => Number(b.id) - Number(a.id));
        const max = Number(q.get('maxResults') ?? 50);
        const start = Number(q.get('nextPageToken') ?? 0);
        const page = list.slice(start, start + max);
        const next = start + max < list.length ? String(start + max) : undefined;
        return res(200, {
          issues: page.map((i) => ({ id: i.id, key: i.key, fields: i.fields, properties: Object.fromEntries(props.filter((p) => p in i.properties).map((p) => [p, i.properties[p]])) })),
          ...(next ? { nextPageToken: next } : { isLast: true }),
        });
      }
      if (path === '/rest/api/3/myself') return res(200, me);
      if ((m = path.match(/^\/rest\/api\/3\/project\/([^/]+)$/)) && method === 'GET') {
        const p = db.projects.get(decodeURIComponent(m[1]));
        return p ? res(200, p) : notFound();
      }
      if (db.extraJira) {
        const out = await db.extraJira({ method, path, q, body, asUser, db });
        if (out) return out;
      }
      throw new Error(`fakeAtlassian: unhandled Jira ${method} ${full}`);
    };
  }

  function confluence(asUser) {
    return async (r, opts = {}) => {
      const method = opts.method ?? 'GET';
      const full = pathOf(r);
      const [path, qs = ''] = full.split('?');
      const q = new URLSearchParams(qs);
      const body = opts.body ? JSON.parse(opts.body) : undefined;
      db.calls.push({ method, path: full, asUser, body, product: 'confluence' });
      let m;
      if (path === '/wiki/api/v2/spaces' && method === 'GET') {
        const keys = (q.get('keys') ?? '').split(',').filter(Boolean);
        return res(200, { results: [...db.spaces.values()].filter((s) => !keys.length || keys.includes(s.key)) });
      }
      if (path === '/wiki/api/v2/spaces' && method === 'POST') {
        const s = { id: String(db.nextId++), key: body.key, name: body.name };
        db.spaces.set(s.key, s);
        return res(200, s);
      }
      if (path === '/wiki/api/v2/pages' && method === 'POST') {
        const dup = [...db.pages.values()].find((p) => p.spaceId === body.spaceId && p.title === body.title);
        if (dup) return res(400, { errors: [{ title: 'A page with this title already exists' }] });
        const p = { id: String(db.nextId++), title: body.title, spaceId: body.spaceId, parentId: body.parentId ?? null, body: body.body?.value ?? '', labels: [], version: { number: 1 }, _links: { webui: `/spaces/X/pages/${db.nextId}` } };
        db.pages.set(p.id, p);
        return res(200, { ...p, _links: { base: 'https://example.atlassian.net/wiki', webui: `/spaces/${body.spaceId}/pages/${p.id}` } });
      }
      if ((m = path.match(/^\/wiki\/api\/v2\/pages\/(\d+)$/))) {
        const p = db.pages.get(m[1]);
        if (!p) return notFound();
        if (method === 'GET') return res(200, { ...p, body: { storage: { value: p.body } } });
        if (method === 'PUT') {
          Object.assign(p, { title: body.title, body: body.body?.value ?? p.body, version: { number: body.version.number } });
          return res(200, p);
        }
      }
      if ((m = path.match(/^\/wiki\/rest\/api\/content\/(\d+)\/label$/)) && method === 'POST') {
        const p = db.pages.get(m[1]);
        if (!p) return notFound();
        p.labels.push(...body.map((l) => l.name));
        return res(200, {});
      }
      if (db.extraConfluence) {
        const out = await db.extraConfluence({ method, path, q, body, asUser, db });
        if (out) return out;
      }
      throw new Error(`fakeAtlassian: unhandled Confluence ${method} ${full}`);
    };
  }

  const userApi = { requestJira: jira(true), requestConfluence: confluence(true) };
  const appApi = { requestJira: jira(false), requestConfluence: confluence(false) };
  __setForgeForTests({ asUser: () => userApi, asApp: () => appApi });
  return { db, addIssue, me, restore: () => __setForgeForTests(null) };
}

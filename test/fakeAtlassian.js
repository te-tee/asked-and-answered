// An in-memory Jira + Confluence that answers the REST calls Asked & Answered makes, so the backend (service, seeder,
// publishing, Rovo tools, portal) can be tested end to end without a site. Only the routes the app uses exist; any
// other call fails loudly so a new call can't slip through untested.
import { __setForgeForTests } from '../src/data/http.js';
import { __setKvsForTests, memoryKvs } from '../src/data/kvs.js';
import { __setGraphForTests } from '../src/graph.js';
import { fakeGraph } from './fakeGraph.js';

const res = (status, body) => ({
  status,
  ok: status >= 200 && status < 300,
  text: async () => (body === undefined || body === null ? '' : JSON.stringify(body)),
  json: async () => body,
});

const pathOf = (r) => (typeof r === 'string' ? r : r?.value ?? String(r));

export function fakeAtlassian({ accountId = 'acc-officer', displayName = 'Rita Officer', browse = () => true, editable = () => true } = {}) {
  // the app's own storage starts empty with each fake site
  const kvStore = memoryKvs();
  __setKvsForTests(kvStore);
  // Teamwork Graph: a stand-in that keeps what it is sent
  const graph = fakeGraph();
  __setGraphForTests(graph);
  const db = {
    issues: new Map(), // key -> { id, key, fields, properties: {}, comments: [] }
    appProps: new Map(),
    projects: new Map(), // key -> { id, key, name, projectTypeKey }
    pages: new Map(), // id -> { id, title, spaceId, body, labels: [], version }
    trash: new Map(), // deleted pages: id -> page (title stays reserved)
    spaces: new Map(), // key -> { id, key, name }
    calls: [],
    serviceDesks: [],
    counters: {},
    requestTypes: [],
    components: [], // { id, project, name, description }
    subtaskType: true, // false: the project has no sub-task work type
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

  // Like Jira's avi:jira:created:issue: a hook set on db.onCreated runs just after the create call returns.
  const created = (key) => {
    if (typeof db.onCreated === 'function') setTimeout(() => db.onCreated({ issue: { key } }), 0);
  };

  const notFound = () => res(404, { errorMessages: ['Not found'] });
  const forbidden = () => res(403, { errorMessages: ['Forbidden'] });

  function jira(asUser) {
    return async (r, opts = {}) => {
      const method = opts.method ?? 'GET';
      const full = pathOf(r);
      const [path, qs = ''] = full.split('?');
      const q = new URLSearchParams(qs);
      const form = typeof FormData !== 'undefined' && opts.body instanceof FormData ? opts.body : null;
      const body = opts.body && !form ? JSON.parse(opts.body) : undefined;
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
        // Like real Forge: the stored value comes back as a JSON string, not an object.
        if (method === 'GET') return db.appProps.has(m[1]) ? res(200, { key: m[1], value: JSON.stringify(db.appProps.get(m[1])) }) : notFound();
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
      // service desk comments (public reply or internal note)
      if ((m = path.match(/^\/rest\/servicedeskapi\/request\/([^/]+)\/comment$/)) && method === 'POST') {
        const i = issueOf(decodeURIComponent(m[1]));
        if (!i) return notFound();
        if (i === 'forbidden') return forbidden();
        if (!i.fields.requestTypeId) return notFound(); // not a customer request
        const c = { id: String(db.nextId++), body: body.body, public: !!body.public, author: me, asUser, servicedesk: true };
        i.comments.push(c);
        return res(201, c);
      }
      // files: uploaded to the service desk first, then sent with a comment; or attached straight to the work item
      if ((m = path.match(/^\/rest\/servicedeskapi\/request\/([^/]+)$/)) && method === 'GET') {
        const i = issueOf(decodeURIComponent(m[1]));
        if (i === 'forbidden') return forbidden();
        if (!i?.fields.requestTypeId) return notFound();
        return res(200, { issueKey: i.key, serviceDeskId: db.serviceDesks.find((x) => x.projectKey === i.fields.project.key)?.id });
      }
      if (/^\/rest\/servicedeskapi\/servicedesk\/\d+\/attachTemporaryFile$/.test(path) && method === 'POST') {
        if (db.denyFiles) return res(403, { errorMessage: 'Attachments are off for this service project' });
        db.temp ??= new Map();
        const out = form.getAll('file').map((f) => ({ temporaryAttachmentId: `temp${db.nextId++}`, fileName: f.name }));
        for (const t of out) db.temp.set(t.temporaryAttachmentId, t.fileName);
        return res(201, { temporaryAttachments: out });
      }
      if ((m = path.match(/^\/rest\/servicedeskapi\/request\/([^/]+)\/attachment$/)) && method === 'POST') {
        const i = issueOf(decodeURIComponent(m[1]));
        if (!i) return notFound();
        if (i === 'forbidden') return forbidden();
        // like Jira: a temporary file can be used once
        if (!body.temporaryAttachmentIds.every((t) => db.temp?.has(t))) return res(400, { errorMessage: 'Unknown temporary attachment' });
        const names = body.temporaryAttachmentIds.map((t) => db.temp.get(t));
        for (const t of body.temporaryAttachmentIds) db.temp.delete(t);
        i.comments.push({ id: String(db.nextId++), body: body.additionalComment?.body ?? '', public: !!body.public, author: me, asUser, servicedesk: true, files: names });
        return res(201, {});
      }
      if ((m = path.match(/^\/rest\/api\/3\/issue\/([^/]+)\/attachments$/)) && method === 'POST') {
        const i = issueOf(decodeURIComponent(m[1]));
        if (!i) return notFound();
        if (i === 'forbidden') return forbidden();
        const names = form.getAll('file').map((f) => f.name);
        i.attachments = [...(i.attachments ?? []), ...names];
        return res(200, names.map((filename) => ({ id: String(db.nextId++), filename })));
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
          for (const op of body.update?.labels ?? []) {
            const labels = new Set(i.fields.labels ?? []);
            if (op.add) labels.add(op.add);
            if (op.remove) labels.delete(op.remove);
            i.fields.labels = [...labels];
          }
          return res(204);
        }
        if (method === 'DELETE') {
          if (asUser && db.denyDelete) return forbidden();
          // like Jira: a request with sub-tasks is only deleted with deleteSubtasks=true, and they go with it
          const subs = [...db.issues.values()].filter((x) => x.fields.parent?.key === i.key);
          if (subs.length && q.get('deleteSubtasks') !== 'true') return res(400, { errorMessages: [`The issue '${i.key}' has subtasks. You must specify the 'deleteSubtasks' parameter to delete this issue and all its subtasks.`], errors: {} });
          for (const x of subs) db.issues.delete(x.key);
          db.issues.delete(i.key);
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
        if (/issue\.property\[aa\.request\]\.demo\s*=\s*1/.test(jql)) list = list.filter((i) => i.properties['aa.request']?.demo === 1);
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
      // projects
      if (path === '/rest/api/3/serverInfo' && method === 'GET') return res(200, { baseUrl: 'https://wrenmouth.atlassian.net' });
      if (path === '/rest/api/3/project/search' && method === 'GET') {
        const qq = (q.get('query') ?? '').toLowerCase();
        return res(200, { values: [...db.projects.values()].filter((p) => !qq || p.name.toLowerCase().includes(qq) || p.key.toLowerCase().includes(qq)) });
      }
      if (path === '/rest/api/3/project' && method === 'POST') {
        if (db.projects.has(body.key)) return res(400, { errors: { projectKey: 'taken' } });
        const p = { id: String(db.nextId++), key: body.key, name: body.name, projectTypeKey: body.projectTypeKey };
        db.projects.set(p.key, p);
        if (body.projectTypeKey === 'service_desk') {
          db.serviceDesks.push({ id: String(db.nextId++), projectKey: p.key, projectId: p.id });
          const sd = db.serviceDesks.at(-1);
          db.requestTypes.push({ id: String(db.nextId++), serviceDeskId: sd.id, name: 'Ask a question', issueTypeId: '10100' });
        }
        return res(201, { id: p.id, key: p.key });
      }
      // service desks, request types, customer requests
      if (path === '/rest/servicedeskapi/servicedesk' && method === 'GET') return res(200, { values: db.serviceDesks, isLastPage: true });
      if ((m = path.match(/^\/rest\/servicedeskapi\/servicedesk\/(\d+)\/requesttype$/))) {
        if (method === 'GET') return res(200, { values: db.requestTypes.filter((t) => t.serviceDeskId === m[1]), isLastPage: true });
        if (method === 'POST') {
          if (db.failRequestTypeCreate) return res(403, { errorMessage: 'no' });
          const t = { id: String(db.nextId++), serviceDeskId: m[1], name: body.name, issueTypeId: body.issueTypeId, description: body.description };
          db.requestTypes.push(t);
          return res(201, t);
        }
      }
      if ((m = path.match(/^\/rest\/servicedeskapi\/servicedesk\/(\d+)\/requesttype\/(\d+)$/)) && method === 'GET') {
        const t = db.requestTypes.find((x) => x.id === m[2]);
        return t ? res(200, t) : notFound();
      }
      if (path === '/rest/servicedeskapi/request' && method === 'POST') {
        const sd = db.serviceDesks.find((x) => x.id === String(body.serviceDeskId));
        if (!sd) return res(400, { errorMessage: 'no desk' });
        const n = (db.counters[sd.projectKey] = (db.counters[sd.projectKey] ?? 0) + 1);
        const i = addIssue({ key: `${sd.projectKey}-${n}`, summary: body.requestFieldValues.summary, description: body.requestFieldValues.description });
        i.fields.requestTypeId = String(body.requestTypeId);
        created(i.key);
        return res(201, { issueId: i.id, issueKey: i.key });
      }
      if (path === '/rest/api/3/issue' && method === 'POST') {
        const pk = body.fields.project.key;
        if (db.rejectSubtaskFields && body.fields.parent && (body.fields.duedate || body.fields.components)) return res(400, { errors: { duedate: 'Field cannot be set. It is not on the appropriate screen.' } });
        const n = (db.counters[pk] = (db.counters[pk] ?? 0) + 1);
        const i = addIssue({ key: `${pk}-${n}`, summary: body.fields.summary });
        i.fields.description = body.fields.description ?? null;
        if (body.fields.parent) {
          const parent = db.issues.get(body.fields.parent.key);
          if (!parent) return res(400, { errors: { parent: 'no parent' } });
          i.fields.parent = { key: parent.key };
          i.fields.issuetype = { id: body.fields.issuetype?.id, name: 'Sub-task', subtask: true };
        }
        if (body.fields.duedate) i.fields.duedate = body.fields.duedate;
        if (body.fields.labels) i.fields.labels = body.fields.labels;
        if (body.fields.components) i.fields.components = body.fields.components.map((c) => db.components.find((x) => x.id === c.id) ?? c);
        created(i.key);
        return res(201, { id: i.id, key: i.key });
      }
      if ((m = path.match(/^\/rest\/api\/3\/issue\/createmeta\/([^/]+)\/issuetypes$/)) && method === 'GET') {
        const types = [{ id: '10100', name: 'Service request', subtask: false }];
        if (db.subtaskType) types.push({ id: '10102', name: 'Sub-task', subtask: true });
        return res(200, { issueTypes: types, maxResults: 50, startAt: 0, total: types.length });
      }
      if ((m = path.match(/^\/rest\/api\/3\/project\/([^/]+)\/components$/)) && method === 'GET') return res(200, db.components.filter((c) => c.project === decodeURIComponent(m[1])));
      if (path === '/rest/api/3/component' && method === 'POST') {
        const c = { id: String(db.nextId++), project: body.project, name: body.name, description: body.description ?? '' };
        db.components.push(c);
        return res(201, c);
      }
      // workflow: Open -> In Progress -> Resolved, plus Canceled
      if ((m = path.match(/^\/rest\/api\/3\/issue\/([^/]+)\/transitions$/))) {
        const i = issueOf(decodeURIComponent(m[1]));
        if (!i) return notFound();
        if (i === 'forbidden') return forbidden();
        const T = {
          21: { id: '21', name: 'Start work', to: { name: 'In Progress', statusCategory: { key: 'indeterminate' } } },
          31: { id: '31', name: 'Resolve', to: { name: 'Resolved', statusCategory: { key: 'done' } } },
          41: { id: '41', name: 'Cancel request', to: { name: 'Canceled', statusCategory: { key: 'done' } } },
        };
        const cat = i.fields.status.statusCategory.key;
        const avail = cat === 'new' ? [T[41], T[21]] : cat === 'indeterminate' ? [T[41], T[31]] : [];
        if (method === 'GET') return res(200, { transitions: avail });
        if (method === 'POST') {
          const t = avail.find((x) => x.id === body.transition.id);
          if (!t) return res(400, { errorMessages: ['bad transition'] });
          i.fields.status = { name: t.to.name, statusCategory: t.to.statusCategory };
          if (t.to.statusCategory.key === 'done') i.fields.resolutiondate = new Date().toISOString();
          return res(204);
        }
      }
      if (path === '/rest/api/3/myself') return res(200, me);
      if (path === '/rest/api/3/user' && method === 'GET') return q.get('accountId') === me.accountId ? res(200, me) : res(404, { errorMessages: ['No such user'] });
      // permission check for another account (the Rovo fallback): BROWSE_PROJECTS on the listed issues
      if (path === '/rest/api/3/permissions/check' && method === 'POST') {
        const ids = (body.projectPermissions ?? []).flatMap((p) => p.issues ?? []).map(String);
        const ok = ids.filter((id) => {
          const i = [...db.issues.values()].find((x) => x.id === id);
          return i && (db.browseFor ?? (() => true))(body.accountId, i.key);
        });
        return res(200, { projectPermissions: [{ permission: 'BROWSE_PROJECTS', issues: ok.map(Number) }] });
      }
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
      if (path === '/wiki/rest/api/space' && method === 'POST') {
        if (db.denySpaceCreate) return forbidden();
        if (db.spaces.has(body.key)) return res(400, { message: 'A space with this key already exists' });
        const s = { id: String(db.nextId++), key: body.key, name: body.name };
        db.spaces.set(s.key, s);
        return res(200, s);
      }
      if (path === '/wiki/api/v2/pages' && method === 'POST') {
        // like real Confluence, a trashed page still holds its title in the space
        const dup = [...db.pages.values(), ...db.trash.values()].find((p) => p.spaceId === body.spaceId && p.title === body.title);
        if (dup) return res(400, { errors: [{ title: 'A page with this title already exists' }] });
        const p = { id: String(db.nextId++), title: body.title, spaceId: body.spaceId, parentId: body.parentId ?? null, body: body.body?.value ?? '', labels: [], version: { number: 1 }, _links: { webui: `/spaces/X/pages/${db.nextId}` } };
        db.pages.set(p.id, p);
        return res(200, { ...p, _links: { base: 'https://example.atlassian.net/wiki', webui: `/spaces/${body.spaceId}/pages/${p.id}` } });
      }
      if ((m = path.match(/^\/wiki\/api\/v2\/pages\/(\d+)$/))) {
        const p = db.pages.get(m[1]);
        if (!p) return notFound();
        if (method === 'GET') return res(200, { ...p, body: { storage: { value: p.body } } });
        if (method === 'DELETE') {
          db.trash.set(m[1], p);
          db.pages.delete(m[1]);
          return res(204);
        }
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

  // db.userNeedsAuth simulates an external MCP client before the user has consented: asUser throws before any HTTP call
  const gate = (fn) => async (...a) => {
    if (db.userNeedsAuth) throw Object.assign(new Error('NEEDS_AUTHENTICATION_ERR: Authentication required'), { status: 401 });
    return fn(...a);
  };
  const userApi = { requestJira: gate(jira(true)), requestConfluence: gate(confluence(true)) };
  const appApi = { requestJira: jira(false), requestConfluence: confluence(false) };
  __setForgeForTests({ asUser: () => userApi, asApp: () => appApi });
  return { db, addIssue, me, userApi, kv: kvStore, graph, restore: () => (__setForgeForTests(null), __setKvsForTests(null), __setGraphForTests(null)) };
}

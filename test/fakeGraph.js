// A stand-in for Teamwork Graph (@forge/teamwork-graph): keeps the objects it is sent, per connection, and answers
// with the same shapes the SDK does. Used by the tests and by the browser sandbox.
// The categories Teamwork Graph accepted on 19 Dec 2026, as its own error message listed them.
const CATEGORIES = ['POST', 'BLOGPOST', 'FORM', 'SHORTCUT', 'web-page', 'DRIVE', 'SPREADSHEET', 'CODE', 'FOLDER', 'PAGE', 'OTHER', 'PDF', 'KNOWLEDGE_ARTICLE', 'AUDIO', 'PRESENTATION', 'VIDEO', 'ARCHIVE', 'NEWS_ARTICLE', 'ARTICLE', 'NOTEBOOK', 'IMAGE', 'DOCUMENT'];

export function fakeGraph({ refuse = null } = {}) {
  const objects = new Map(); // `${connectionId}|${id}` -> { object, properties }
  const calls = [];
  // A delete by properties lands late: the real graph applied one after a send that followed it at once, wiping the
  // freshly sent answers (seen live, 19 Dec 2026). Here it is applied after the next call of any kind.
  let late = [];
  const settle = () => {
    for (const { properties, connectionId } of late) {
      for (const [k, v] of objects) {
        if (k.startsWith(`${connectionId}|`) && Object.entries(properties).every(([p, val]) => v.properties[p] === val)) objects.delete(k);
      }
    }
    late = [];
  };
  return {
    simulated: true,
    objects,
    calls,
    async setObjects({ objects: list, properties = {}, connectionId }) {
      calls.push({ op: 'set', n: list.length, properties, connectionId });
      try {
        return this._set(list, properties, connectionId);
      } finally {
        settle();
      }
    },
    _set(list, properties, connectionId) {
      if (refuse) return { success: false, error: refuse };
      if (!Array.isArray(list) || list.length < 1 || list.length > 100) return { success: false, error: 'objects must hold 1 to 100 items' };
      // the real service refuses the whole request when a category is outside its enum (seen live: "WEB_PAGE")
      const wrong = list.find((o) => !CATEGORIES.includes(o['atlassian:document']?.type?.category));
      if (wrong) return { success: false, error: `Bad Request - Cannot deserialize value of type AtlassianDocumentCategory from String "${wrong['atlassian:document']?.type?.category}"` };
      const accepted = [];
      const rejected = [];
      for (const o of list) {
        // documented principals only: the real graph keeps an 'EVERYONE' object but search never shows it
        const who = (Array.isArray(o.permissions) ? o.permissions : [o.permissions]).flatMap((p) => p?.accessControls ?? []).flatMap((a) => a.principals ?? []);
        const bad = !who.length || who.some((p) => !['USER', 'GROUP', 'ATLASSIAN_WORKSPACE', 'CONTAINER'].includes(p.type)) || !o.id || !o.url || !o.createdAt || !o.permissions || !o['atlassian:document']?.content?.mimeType || !o.displayName;
        if (bad) rejected.push({ entityType: 'atlassian:document', objectId: { id: o.id }, errors: [{ key: 'invalid', message: 'missing a required field' }] });
        else {
          objects.set(`${connectionId}|${o.id}`, { object: o, properties });
          accepted.push({ entityType: 'atlassian:document', objectId: { id: o.id } });
        }
      }
      return { success: true, results: { accepted, rejected } };
    },
    async deleteObjectsByProperties({ properties, objectType, connectionId }) {
      calls.push({ op: 'delete', properties, objectType, connectionId });
      settle();
      late.push({ properties, connectionId });
      return { success: true };
    },
    async deleteObjectsByExternalId({ objectType, externalIds, connectionId }) {
      calls.push({ op: 'deleteIds', n: externalIds.length, objectType, connectionId });
      settle();
      if (externalIds.length > 100) return { success: false, error: 'at most 100 ids' };
      for (const id of externalIds) objects.delete(`${connectionId}|${id}`);
      return { success: true };
    },
    async getObjectByExternalId({ externalId, connectionId }) {
      settle();
      return { success: true, object: objects.get(`${connectionId}|${externalId}`)?.object ?? null };
    },
    async getObjectIndexStatusByExternalId({ objectType, externalId, connectionId }) {
      settle();
      const held = objects.has(`${connectionId}|${externalId}`);
      return { success: true, objectType, externalId, entityId: externalId, status: held ? 'INDEXED' : 'NOT_INDEXED', checkedAt: new Date().toISOString() };
    },
    /** What Rovo Search would find for some words, the way a judge would try it. */
    search(words) {
      settle();
      const terms = String(words).toLowerCase().split(/\s+/).filter(Boolean);
      return [...objects.values()].map((v) => v.object).filter((o) => terms.every((t) => o['atlassian:document'].content.text.toLowerCase().includes(t)));
    },
  };
}

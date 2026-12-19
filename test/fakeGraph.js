// A stand-in for Teamwork Graph (@forge/teamwork-graph): keeps the objects it is sent, per connection, and answers
// with the same shapes the SDK does. Used by the tests and by the browser sandbox.
export function fakeGraph({ refuse = null } = {}) {
  const objects = new Map(); // `${connectionId}|${id}` -> { object, properties }
  const calls = [];
  return {
    simulated: true,
    objects,
    calls,
    async setObjects({ objects: list, properties = {}, connectionId }) {
      calls.push({ op: 'set', n: list.length, properties, connectionId });
      if (refuse) return { success: false, error: refuse };
      if (!Array.isArray(list) || list.length < 1 || list.length > 100) return { success: false, error: 'objects must hold 1 to 100 items' };
      const accepted = [];
      const rejected = [];
      for (const o of list) {
        const bad = !o.id || !o.url || !o.createdAt || !o.permissions || !o['atlassian:document']?.content?.mimeType || !o.displayName;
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
      for (const [k, v] of objects) {
        if (k.startsWith(`${connectionId}|`) && Object.entries(properties).every(([p, val]) => v.properties[p] === val)) objects.delete(k);
      }
      return { success: true };
    },
    /** What Rovo Search would find for some words, the way a judge would try it. */
    search(words) {
      const terms = String(words).toLowerCase().split(/\s+/).filter(Boolean);
      return [...objects.values()].map((v) => v.object).filter((o) => terms.every((t) => o['atlassian:document'].content.text.toLowerCase().includes(t)));
    },
  };
}

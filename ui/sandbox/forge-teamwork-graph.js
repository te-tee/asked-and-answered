// Stand-in for @forge/teamwork-graph in the browser sandbox. The in-memory site (test/fakeAtlassian.js) swaps in
// test/fakeGraph.js at start-up, so this is only reached if something runs before it.
const offline = async () => ({ success: false, error: 'No Teamwork Graph in the sandbox' });
export const graph = { setObjects: offline, deleteObjectsByProperties: offline, deleteObjectsByExternalId: offline };
export const types = {};
export default graph;

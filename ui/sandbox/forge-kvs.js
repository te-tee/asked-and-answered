// Stand-in for @forge/kvs in the browser sandbox. The in-memory site (test/fakeAtlassian.js) swaps in a Map at
// start-up, so this is only reached if something runs before it.
const offline = async () => {
  throw new Error('No storage in the sandbox');
};
export const kvs = { get: offline, set: offline, delete: offline };
export default kvs;

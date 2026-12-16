// Stand-in for @forge/api in the browser sandbox. The real backend code runs here; its calls to Jira and Confluence
// go to the in-memory site from test/fakeAtlassian.js, which replaces asUser/asApp at start-up.
export function route(strings, ...values) {
  let value = strings[0];
  values.forEach((v, i) => {
    value += encodeURIComponent(String(v)) + strings[i + 1];
  });
  return { value };
}
export const assumeTrustedRoute = (value) => ({ value });
const offline = () => {
  throw new Error('No site in the sandbox');
};
export const asUser = () => ({ requestJira: offline, requestConfluence: offline });
export const asApp = () => ({ requestJira: offline, requestConfluence: offline });
export const getAppContext = () => ({});
export default { asUser, asApp, route };

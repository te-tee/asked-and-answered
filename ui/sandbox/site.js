// The sandbox site: an in-memory Jira and Confluence with the Wrenmouth demo loaded by the app's own demo loader.
// Nothing leaves the browser.
import { fakeAtlassian } from '../../test/fakeAtlassian.js';
import { runNextStep } from '../../src/seed/seed.js';
import { handler } from '../../src/index.js';
import { getConfig } from '../../src/store.js';
import { PROJECT } from '../../src/seed/scenario.js';
import { onRequestCreated } from '../../src/arrival.js';
import { nav } from './nav.js';

export const site = { fake: null, resolvers: handler, hero: null, projectKey: null, projectName: PROJECT.name, requestTypeId: null, serviceDeskId: null };

export async function boot() {
  site.fake = fakeAtlassian({ accountId: 'acc-sandbox', displayName: 'Sam Records' });
  let st;
  for (let i = 0; i < 500; i++) {
    st = await runNextStep();
    if (st.state.done || st.state.error) break;
  }
  if (st.state.error) throw new Error(st.state.error);
  site.hero = st.state.hero;
  site.projectKey = st.state.projectKey;
  const cfg = await getConfig();
  site.requestTypeId = Number(cfg.requestTypeId);
  site.serviceDeskId = Number(cfg.serviceDeskId);
  // From now on, every new request goes through the app's arrival trigger, as avi:jira:created:issue would on a site.
  site.fake.db.onCreated = (event) => onRequestCreated(event).then(() => nav.changed());
  return site;
}

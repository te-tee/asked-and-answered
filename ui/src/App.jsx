import React from 'react';
import Panel from './views/Panel.jsx';
import Admin from './views/Admin.jsx';
import Desk from './views/Desk.jsx';
import PortalCreate from './views/PortalCreate.jsx';
import PortalDetail from './views/PortalDetail.jsx';
import Context, { DraftModal } from './views/Context.jsx';

// One bundle, several Forge modules: pick the view from the module type.
export default function App({ context }) {
  const type = context?.extension?.type;
  if (context?.extension?.modal?.draft) return <DraftModal context={context} />;
  if (type === 'jira:issueContext') return <Context context={context} />;
  if (type === 'jira:adminPage') return <Admin context={context} />;
  if (type === 'jira:projectPage') return <Desk context={context} />;
  if (type === 'jiraServiceManagement:portalRequestCreatePropertyPanel') return <PortalCreate context={context} />;
  if (type === 'jiraServiceManagement:portalRequestDetail') return <PortalDetail context={context} />;
  return <Panel context={context} />;
}

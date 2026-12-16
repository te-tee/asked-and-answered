import React from 'react';
import { router } from '@forge/bridge';

/** An issue key that opens the issue in Jira (the host page navigates, the panel stays an iframe). */
export default function IssueLink({ issueKey, children }) {
  const open = (e) => {
    e.preventDefault();
    router.navigate(`/browse/${issueKey}`).catch(() => {});
  };
  return (
    <a className="issue-link" href={`/browse/${issueKey}`} onClick={open}>
      {children ?? issueKey}
    </a>
  );
}

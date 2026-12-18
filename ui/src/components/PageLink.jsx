import React from 'react';
import { router } from '@forge/bridge';

/** A link to a Confluence page or any outside URL: opens in a new tab through Forge (iframes can't open tabs directly). */
export default function PageLink({ url, children, onOpen }) {
  const open = (e) => {
    e.preventDefault();
    onOpen?.();
    router.open(url).catch(() => {});
  };
  return (
    <a href={url} onClick={open} target="_blank" rel="noreferrer" className="page-link">
      {children}
    </a>
  );
}

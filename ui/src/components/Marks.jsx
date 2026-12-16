import React from 'react';

/** Text with the matched words highlighted: segments come from the engine's highlight(). */
export default function Marks({ segs, text }) {
  if (!segs?.length) return <>{text}</>;
  return <>{segs.map((s, i) => (s.hit ? <mark key={i}>{s.t}</mark> : <React.Fragment key={i}>{s.t}</React.Fragment>))}</>;
}

// Act 5 — Graphics (0:28–0:33) · global frames 1680–1980.
// Placeholder. Owner thread: folder tiles flip with a "0 requests" tag (T.graphics.tiles / zeroTag);
// a 200 units/sec gauge holds flat (gauge); three duplicate calls collapse into one (collapse).
// Line: "Folders flip instantly. Gmail is asked once." (T.graphics.line).
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { T } from '../timeline';
import { Placeholder } from './_placeholder';

export const Graphics: React.FC<{ from?: number }> = ({ from = T.graphics.from }) => {
  const f = useCurrentFrame() + from;
  return (
    <Placeholder
      f={f}
      start={T.graphics.from}
      end={T.graphics.to}
      act="Graphics"
      time="0:28–0:33"
      line="Folders flip instantly. Gmail is asked once."
    />
  );
};
export const graphicsDuration = T.graphics.to - T.graphics.from;

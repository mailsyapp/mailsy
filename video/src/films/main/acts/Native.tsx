// Act 6 — Native (0:33–0:40) · global frames 1980–2400.
// Placeholder. Owner thread: window on a desktop (T.native.window); macOS / Windows / Linux marks
// (platforms); keychain lock (keychain); AGPL-3.0 (license). The window stays on screen into the
// claim and the lockup grows out of it.
// Line: "A real desktop app. Open source. Yours." (T.native.line).
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { T } from '../timeline';
import { Placeholder } from './_placeholder';

export const Native: React.FC<{ from?: number }> = ({ from = T.native.from }) => {
  const f = useCurrentFrame() + from;
  return (
    <Placeholder
      f={f}
      start={T.native.from}
      end={T.native.to}
      act="Native"
      time="0:33–0:40"
      line="A real desktop app. Open source. Yours."
    />
  );
};
export const nativeDuration = T.native.to - T.native.from;

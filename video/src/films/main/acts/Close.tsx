// Act 7 — Close (0:40–0:45) · global frames 2400–2700.
// Placeholder. Owner thread: claim over the window, "Fast, beautiful, keyboard-first email."
// (T.claim.from → T.claim.to, line at T.claim.line); then the lockup grows out of the window:
// icon (T.lockupBeat.icon), wordmark (wordmark), download line "Mailsy. Download for macOS,
// Windows, and Linux." (download). Lockup is exactly 2.5 s (2550–2700), no sound effect on it.
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { T } from '../timeline';
import { Placeholder } from './_placeholder';

export const Close: React.FC<{ from?: number }> = ({ from = T.claim.from }) => {
  const f = useCurrentFrame() + from;
  return (
    <Placeholder
      f={f}
      start={T.claim.from}
      end={T.lockupBeat.to}
      act="Close"
      time="0:40–0:45"
      line={'Fast, beautiful, keyboard-first email.\nMailsy. Download for macOS, Windows, and Linux.'}
    />
  );
};
export const closeDuration = T.lockupBeat.to - T.claim.from;

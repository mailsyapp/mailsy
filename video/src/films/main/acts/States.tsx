// Act 2 — States (0:04–0:10) · global frames 240–600.
// Placeholder. Owner thread: e settles "Deploy window" (row arcs Open → Settled, both counts move;
// T.states.settleKey / settleMove / settleLand); s opens the numbered snooze picker
// (T.states.snoozeKey / pickerOpen); 2 snoozes it (T.states.snoozePick); the row lands in Snoozed
// with "Tue 9:00 AM" (T.states.snoozeLand). Line: "Open. Waiting. Snoozed. Settled." (T.states.line).
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { T } from '../timeline';
import { Placeholder } from './_placeholder';

export const States: React.FC<{ from?: number }> = ({ from = T.states.from }) => {
  const f = useCurrentFrame() + from;
  return (
    <Placeholder
      f={f}
      start={T.states.from}
      end={T.states.to}
      act="States"
      time="0:04–0:10"
      line="Open. Waiting. Snoozed. Settled."
    />
  );
};
export const statesDuration = T.states.to - T.states.from;

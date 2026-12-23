// Act 3 — Keyboard (0:10–0:21) · global frames 600–1260.
// Placeholder. Owner thread: j j k move focus (T.keyboard.j1 / j2 / k); Enter opens (enter);
// r replies with the cursor in the body (reply); short typed reply (typeStart → typeEnd);
// ⌘↵ sends (send); Undo counts down (undoStart → undoEnd); z pulls it back (undoKey);
// # trashes (trashKey); v restores (restoreKey); Shift+U marks unread (unreadKey); ?
// opens the shortcut sheet (sheetKey). Lines: "Every action is a key." (line1), then
// "The whole app on one screen." (line2). Keycaps travel with the action they cause.
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { T } from '../timeline';
import { Placeholder } from './_placeholder';

export const Keyboard: React.FC<{ from?: number }> = ({ from = T.keyboard.from }) => {
  const f = useCurrentFrame() + from;
  return (
    <Placeholder
      f={f}
      start={T.keyboard.from}
      end={T.keyboard.to}
      act="Keyboard"
      time="0:10–0:21"
      line={'Every action is a key.\nThe whole app on one screen.'}
    />
  );
};
export const keyboardDuration = T.keyboard.to - T.keyboard.from;

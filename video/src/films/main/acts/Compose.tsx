// Act 4 — Compose (0:21–0:28) · global frames 1260–1680.
// Placeholder. Owner thread: typing "ada" opens autocomplete (T.compose.typeStart → typeEnd);
// accept (accept); subject (subjectStart → subjectEnd); attachment chip (attach); "Draft saved"
// badge (draftSaved); ⌘↵ (send); focus returns to the list (focusBack).
// Line: "Drafts save themselves. Undo catches a send." (T.compose.line).
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { T } from '../timeline';
import { Placeholder } from './_placeholder';

export const Compose: React.FC<{ from?: number }> = ({ from = T.compose.from }) => {
  const f = useCurrentFrame() + from;
  return (
    <Placeholder
      f={f}
      start={T.compose.from}
      end={T.compose.to}
      act="Compose"
      time="0:21–0:28"
      line="Drafts save themselves. Undo catches a send."
    />
  );
};
export const composeDuration = T.compose.to - T.compose.from;

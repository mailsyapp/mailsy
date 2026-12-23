// Act 1 — Cold open (0:00–0:04) · global frames 0–240.
// Placeholder: renders the real poster frame (<Poster />) so T.poster.at (180) is the crafted image now.
// Owner thread replaces this with the full cold open: full inbox already moving at frame 0; stray
// chrome slides out (T.coldOpen.chromeOut); dark sidebar wipes in (T.coldOpen.sidebarIn); rows regroup
// under Open / Waiting / Snoozed / Settled as counts tick (T.coldOpen.regroup); line "Your inbox,
// sorted by what it means." from T.coldOpen.line; resolve into <Poster /> from T.coldOpen.posterFrom
// and hold it to 240 (the poster hold). Keep T.poster.at matching the poster image.
import React from 'react';
import { Poster } from '../Poster';
import { T } from '../timeline';

export const ColdOpen: React.FC<{ from?: number }> = () => <Poster />;
export const coldOpenDuration = T.coldOpen.to - T.coldOpen.from;

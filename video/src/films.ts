// The films in this project. Each registers as its own composition (and is reachable by the Sheet).
import type React from 'react';
import { Film, duration } from './films/main/Film';
import { Poster, posterDuration } from './films/main/Poster';
import { Close, closeDuration } from './films/main/acts/Close';
import { ColdOpen, coldOpenDuration } from './films/main/acts/ColdOpen';
import { Compose, composeDuration } from './films/main/acts/Compose';
import { Graphics, graphicsDuration } from './films/main/acts/Graphics';
import { Keyboard, keyboardDuration } from './films/main/acts/Keyboard';
import { Native, nativeDuration } from './films/main/acts/Native';
import { States, statesDuration } from './films/main/acts/States';
import { ReelType, reelTypeDuration } from './films/library/ReelType';
import { ReelTurns, reelTurnsDuration } from './films/library/ReelTurns';
import { ReelFx, reelFxDuration } from './films/library/ReelFx';
import { ReelCamera, reelCameraDuration } from './films/library/ReelCamera';
import { ReelUi, reelUiDuration } from './films/library/ReelUi';
import { ReelHosts, reelHostsDuration } from './films/library/ReelHosts';
import { ReelObjects, reelObjectsDuration } from './films/library/ReelObjects';
import { ReelGrounds, reelGroundsDuration } from './films/library/ReelGrounds';
import { ReelDesigns, reelDesignsDuration } from './films/library/ReelDesigns';

export const FILMS: Record<string, { component: React.FC; duration: number; fps: number; width?: number; height?: number }> = {
  // The film: 45 s, 1080p60, 2700 frames.
  main: { component: Film, duration, fps: 60 },
  // The poster frame, built for real (cold open's settled inbox, 1.5 s hold).
  poster: { component: Poster, duration: posterDuration, fps: 60 },
  // Each act alone, at its own length and the film's 60 fps: review with
  // `node scripts/frames.mjs sheet --film <id>` / `still --film <id> --frame <local frame>`.
  // Local frame 0 maps to the act's `from` in T (e.g. States local 0 = global 240).
  coldOpen: { component: ColdOpen, duration: coldOpenDuration, fps: 60 },
  states: { component: States, duration: statesDuration, fps: 60 },
  keyboard: { component: Keyboard, duration: keyboardDuration, fps: 60 },
  compose: { component: Compose, duration: composeDuration, fps: 60 },
  graphics: { component: Graphics, duration: graphicsDuration, fps: 60 },
  native: { component: Native, duration: nativeDuration, fps: 60 },
  close: { component: Close, duration: closeDuration, fps: 60 },
  // the motion library's reels: every piece of a category, named, in catalogue order (frames.mjs library --strip <Name>)
  'library-type': { component: ReelType, duration: reelTypeDuration, fps: 30 },
  'library-turns': { component: ReelTurns, duration: reelTurnsDuration, fps: 30 },
  'library-fx': { component: ReelFx, duration: reelFxDuration, fps: 30 },
  'library-camera': { component: ReelCamera, duration: reelCameraDuration, fps: 30 },
  'library-ui': { component: ReelUi, duration: reelUiDuration, fps: 30 },
  'library-hosts': { component: ReelHosts, duration: reelHostsDuration, fps: 30 },
  'library-objects': { component: ReelObjects, duration: reelObjectsDuration, fps: 30 },
  'library-grounds': { component: ReelGrounds, duration: reelGroundsDuration, fps: 30 },
  'library-designs': { component: ReelDesigns, duration: reelDesignsDuration, fps: 30 },
};

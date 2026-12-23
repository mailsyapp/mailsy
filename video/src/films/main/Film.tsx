// Mailsy launch film — 45 s at 1080p60 (2700 frames). Skeleton only.
//
// World tokens (full set in world.ts, from src/renderer/src/assets/main.css + dark sidebar restyle):
//   ground #f2f3ef · paper #ffffff · ink #1a1a1a · muted #5f6368 · line #e4e6e0
//   dark sidebar #0d0d0d / surface #141414 / ink #ededed / soft #c4c4c4 / muted #8f8f8f / white-alpha lines
//   accent #1a73e8 (links, focus) · send #236348 · warn #955a19 on #fbf3e8 · danger #c5221f
//   statement face Inter (fonts.inter) 450–600; lines 50–78 px centred on the ground (poster line 60 px)
//   UI themes UI (light) / SIDE (dark) · radius 6/8/9/12/22/999 · light from above, soft layered shadows
//   texture: flat clean ground, hairline rules only, no grain
//
// One act per file in acts/<Act>.tsx; every act reads the shared T from timeline.ts. Each act is
// also registered alone in src/films.ts (fps 60, duration = its window), and receives its global
// start frame so `useCurrentFrame() + from` is the same global frame in both places.
// Sound: cues live in sound.ts (CUES, read T); the licensed bed is fetched as public/music/bed.mp3.
import React from 'react';
import { AbsoluteFill, Sequence } from 'remotion';
import { Cues, Ground, Music } from '../../kit';
import { Close } from './acts/Close';
import { ColdOpen } from './acts/ColdOpen';
import { Compose } from './acts/Compose';
import { Graphics } from './acts/Graphics';
import { Keyboard } from './acts/Keyboard';
import { Native } from './acts/Native';
import { States } from './acts/States';
import { CUES } from './sound';
import { JOINS, T } from './timeline';
import { WORLD } from './world';

export { JOINS };
export const duration = T.end;

export const Film: React.FC = () => (
  <AbsoluteFill style={{ background: WORLD.ground }}>
    <Ground color={WORLD.ground} />
    <Sequence from={T.coldOpen.from} durationInFrames={T.coldOpen.to - T.coldOpen.from} name="Cold open">
      <ColdOpen />
    </Sequence>
    <Sequence from={T.states.from} durationInFrames={T.states.to - T.states.from} name="States">
      <States />
    </Sequence>
    <Sequence from={T.keyboard.from} durationInFrames={T.keyboard.to - T.keyboard.from} name="Keyboard">
      <Keyboard />
    </Sequence>
    <Sequence from={T.compose.from} durationInFrames={T.compose.to - T.compose.from} name="Compose">
      <Compose />
    </Sequence>
    <Sequence from={T.graphics.from} durationInFrames={T.graphics.to - T.graphics.from} name="Graphics">
      <Graphics />
    </Sequence>
    <Sequence from={T.native.from} durationInFrames={T.native.to - T.native.from} name="Native">
      <Native />
    </Sequence>
    <Sequence from={T.claim.from} durationInFrames={T.lockupBeat.to - T.claim.from} name="Close">
      <Close />
    </Sequence>
    {/* Sound: bed enters with the first idea (f36), lifts on the claim (f2400), rings out under the lockup to f2700.
        fit: --hit 2400 --len 2700 --enter 36 --fps 60 -> startFrom 165.81 (Autofahren, 117 BPM). */}
    <Music
      src="music/bed.mp3"
      startFrom={165.81}
      enterAt={T.coldOpen.line}
      volume={0.55}
      fadeIn={12}
      fadeOut={90}
      breaths={[T.compose.from, T.claim.line]}
      breathLen={15}
    />
    <Cues cues={CUES} />
  </AbsoluteFill>
);

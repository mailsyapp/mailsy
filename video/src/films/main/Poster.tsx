// The poster frame: the settled cold-open inbox on the world ground.
//
// Built from the same shared Mailsy UI (900×670 app window scaled to 806 px tall) and geometry
// as ColdOpen's settled state, so the handoff at T.coldOpen.posterFrom is continuous and the
// standalone `poster` composition matches the film's poster hold. It is registered as its own
// composition `poster` (90 f = 1.5 s) so it can be rendered and judged alone.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { fonts, Ground, live, Words } from '../../kit';
import { T } from './timeline';
import { WORLD } from './world';
import { APP, AppWindow, DEPLOY_THREAD, ReaderStage, ReaderThreadCard, Sidebar, initialSections } from './ui';

const LINE = 'Your inbox, sorted by what it means.';
const S_POSTER = 806 / 670;
const WIN_X = (1920 - APP.w * S_POSTER) / 2;
const WIN_Y = 186;

export const Poster: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const idle = live(f, { fps, drift: 1.4, push: 0.006, roll: 0, seed: 7 });
  return (
    <Ground color={WORLD.ground}>
      <AbsoluteFill style={{ fontFamily: fonts.inter, color: WORLD.ink }}>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transform: `translate3d(${idle.x}px, ${idle.y}px, 0) scale(${idle.scale})`,
            transformOrigin: '50% 55%',
          }}
        >
          {/* the line sits on the ground, 8 % clear of every edge */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: 88, display: 'flex', justifyContent: 'center' }}>
            <Words
              text={LINE}
              start={-1000}
              arrive="rise"
              gap={3.5}
              dur={14}
              style={{ fontSize: 60, fontWeight: 520, letterSpacing: '-0.018em', lineHeight: 1.15, color: WORLD.ink }}
            />
          </div>

          {/* the app window: dark monochrome sidebar + white reading pane */}
          <AppWindow
            scale={S_POSTER}
            style={{ position: 'absolute', left: WIN_X, top: WIN_Y }}
            sidebar={<Sidebar sections={initialSections()} />}
          >
            <ReaderStage>
              <ReaderThreadCard title={DEPLOY_THREAD.title} messages={DEPLOY_THREAD.messages} toolFocus="reply" />
            </ReaderStage>
          </AppWindow>
        </div>
      </AbsoluteFill>
    </Ground>
  );
};

/** `poster` composition length: 90 frames = 1.5 s (the poster hold in the cold open). */
export const posterDuration = T.poster.to - T.poster.from;

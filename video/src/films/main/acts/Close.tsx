// Act 5 — Close (0:28–0:30.5) · global frames 1680–1830.
// The lockup starts from Compose's outgoing window pose (no jump): the Compose window condenses
// into the Mailsy app icon, the wordmark arrives beside it and the download line lands under it
// (T.lockupBeat.from → T.lockupBeat.to, 2.5 s).
import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { at, ease, fonts, Ground, logMix, mix, softShadow, useTextLayout, Words } from '../../../kit';
import { APP } from '../ui';
import { T } from '../timeline';
import { WORLD } from '../world';
import { ComposeWindowInterior, composeWindowBox } from './Compose';

const ICON_SIZE = 156;
const ICON_GAP = 30;
const ROW_Y = 496;

const WORD_STYLE: React.CSSProperties = {
  fontFamily: fonts.inter,
  fontSize: 96,
  fontWeight: 600,
  letterSpacing: '-0.035em',
  lineHeight: 1.05,
  color: WORLD.ink,
  whiteSpace: 'nowrap',
};

const DOWNLOAD_STYLE: React.CSSProperties = {
  fontFamily: fonts.inter,
  fontSize: 42,
  fontWeight: 460,
  letterSpacing: '-0.012em',
  lineHeight: 1.2,
  color: WORLD.inkSoft,
  whiteSpace: 'nowrap',
};

export const Close: React.FC<{ from?: number }> = ({ from = T.lockupBeat.from }) => {
  const f = useCurrentFrame() + from;
  const L = T.lockupBeat;
  // kit components (Words) read the sequence-local frame; act logic above runs on global f
  const local = (g: number) => g - from;

  // wordmark width lays out the lockup; the icon sits at its left, the wordmark beside it
  const wm = useTextLayout('Mailsy', WORD_STYLE);
  const wmW = wm.ready ? wm.width : 300;
  const wmH = wm.ready ? wm.height : 101;
  const totalW = ICON_SIZE + ICON_GAP + wmW;
  const lockupLeft = 960 - totalW / 2;
  const iconX = lockupLeft + ICON_SIZE / 2;
  const wordLeft = lockupLeft + ICON_SIZE + ICON_GAP;

  // Compose's outgoing window pose at T.compose.to: start exactly there, then condense into the icon.
  const A = composeWindowBox(T.compose.to);
  const s0 = A.w / APP.w;
  const moveP = at(f, L.from, 12, ease.inOut);
  const shrink = at(f, L.from, 22, ease.inOut);
  const winCx = mix(moveP, A.x, iconX);
  const winCy = mix(moveP, A.y, ROW_Y);
  const winScale = logMix(shrink, 1, 0.02);
  const showWindow = f < L.from + 24;

  // icon grows out of the collapsing window at its rest spot
  const iconP = at(f, L.icon, 28, ease.soft);
  const iconScale = mix(iconP, 0.05, 1);

  // a slow creep keeps the lockup alive without moving the ending
  const creep = 1 + 0.008 * at(f, L.download, 100, ease.out);

  return (
    <Ground color={WORLD.ground}>
      <AbsoluteFill style={{ fontFamily: fonts.inter, color: WORLD.ink }}>
        <AbsoluteFill style={{ transform: `scale(${creep})`, transformOrigin: '960px 540px' }}>
          {/* the Compose window at its outgoing pose; condenses into the icon */}
          {showWindow && (
            <div
              style={{
                position: 'absolute',
                left: winCx - A.w / 2,
                top: winCy - A.h / 2,
                width: A.w,
                height: A.h,
                borderRadius: 22,
                overflow: 'hidden',
                border: `1px solid ${WORLD.line}`,
                background: WORLD.paper,
                boxShadow: `0 0 0 1px rgba(255,255,255,0.65) inset, ${softShadow(4, WORLD.ground)}`,
                boxSizing: 'border-box',
                transform: `scale(${winScale})`,
                transformOrigin: '50% 50%',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: APP.w,
                  height: APP.h,
                  transform: `scale(${s0})`,
                  transformOrigin: '0 0',
                }}
              >
                <ComposeWindowInterior f={f} />
              </div>
            </div>
          )}

          {/* app icon */}
          {f >= L.icon && (
            <Img
              src={staticFile(WORLD.icon)}
              style={{
                position: 'absolute',
                left: iconX - ICON_SIZE / 2,
                top: ROW_Y - ICON_SIZE / 2,
                width: ICON_SIZE,
                height: ICON_SIZE,
                objectFit: 'contain',
                transform: `scale(${iconScale})`,
                transformOrigin: '50% 50%',
                filter: iconP < 0.99 ? `blur(${mix(iconP, 4, 0).toFixed(2)}px)` : undefined,
              }}
            />
          )}

          {/* wordmark */}
          {f >= L.wordmark && (
            <div style={{ position: 'absolute', left: wordLeft, top: ROW_Y - wmH / 2 }}>
              <Words text="Mailsy" by="char" arrive="cut" gap={2.4} start={local(L.wordmark)} style={WORD_STYLE} />
            </div>
          )}

          {/* download line */}
          {f >= L.download && (
            <div style={{ position: 'absolute', left: 0, right: 0, top: ROW_Y + ICON_SIZE / 2 + 38 }}>
              <Words text="Download for macOS, Windows, and Linux." by="line" arrive="cut" start={local(L.download)} style={DOWNLOAD_STYLE} />
            </div>
          )}
        </AbsoluteFill>
      </AbsoluteFill>
    </Ground>
  );
};

export const closeDuration = T.lockupBeat.to - T.lockupBeat.from;

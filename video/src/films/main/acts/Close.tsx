// Act 6 — Close (0:35–0:40) · global frames 2100–2400.
// Claim "Fast, beautiful, keyboard-first email." over the window (T.claim), then the lockup grows
// out of the window: it condenses into the Mailsy app icon, the wordmark arrives beside it and the
// download line lands under it (T.lockup → T.lockupBeat.to, exactly 2.5 s).
import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { at, ease, fonts, Ground, logMix, mix, useTextLayout, Words } from '../../../kit';
import { T } from '../timeline';
import { WORLD } from '../world';
import { LINE_STYLE, LINE_TOP, MailsyWindow, WIN } from './Native';

const ICON_SIZE = 156;
const ICON_GAP = 30;
const ROW_Y = 496;
const WINDOW_CENTER_Y = WIN.y + WIN.h / 2;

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

export const Close: React.FC<{ from?: number }> = ({ from = T.claim.from }) => {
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

  // claim arrives on a push, cut on at T.claim.line; leaves on the lockup frame
  const claimPush = mix(at(f, T.claim.line, 30, ease.soft), 1.06, 1);

  // the window condenses into the icon: it moves onto the icon's spot first, then shrinks behind it
  const moveP = at(f, T.lockup, 12, ease.inOut);
  const shrink = at(f, T.lockup, 22, ease.inOut);
  const winT = `translate(${mix(moveP, 0, iconX - 960)}px, ${mix(moveP, 0, ROW_Y - WINDOW_CENTER_Y)}px) scale(${logMix(shrink, 1, 0.02)})`;
  const showWindow = f < T.lockup + 24;

  // icon grows out of the collapsing window at its rest spot
  const iconP = at(f, L.icon, 28, ease.soft);
  const iconScale = mix(iconP, 0.05, 1);

  // a slow creep keeps the lockup alive without moving the ending
  const creep = 1 + 0.008 * at(f, L.download, 100, ease.out);

  return (
    <Ground color={WORLD.ground}>
      <AbsoluteFill style={{ fontFamily: fonts.inter, color: WORLD.ink }}>
        <AbsoluteFill style={{ transform: `scale(${creep})`, transformOrigin: '960px 540px' }}>
          {/* claim over the window */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: LINE_TOP, transform: `scale(${claimPush})`, transformOrigin: '50% 50%' }}>
            <Words
              text="Fast, beautiful, keyboard-first email."
              by="line"
              arrive="cut"
              start={local(T.claim.line)}
              leaveAt={local(T.lockup)}
              leave="cut"
              style={LINE_STYLE}
            />
          </div>

          {/* the window, carried from Native in the same place; condenses into the icon */}
          {showWindow && (
            <AbsoluteFill style={{ transform: winT, transformOrigin: `960px ${WINDOW_CENTER_Y}px` }}>
              <MailsyWindow f={f} />
            </AbsoluteFill>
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

export const closeDuration = T.lockupBeat.to - T.claim.from;

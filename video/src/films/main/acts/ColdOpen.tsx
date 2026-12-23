// Act 1 — Cold open (0:00–0:04) · global frames 0–240.
//
// 0–24   full browser inbox already moving under stray browser chrome (rows drift/scan, slow push).
// 24–72  chrome slides out accelerating; rows lift and gather into one tilted pile; line builds from f36.
// 72–120 dark sidebar plane wipes in from the left; loose rows settle under the header; reader card settles.
// 120–150 rows regroup under Open / Waiting / Snoozed / Settled as all four counts tick in whole digits;
//         camera resolves to the poster's window box.
// 150–240 resolves into <Poster /> from T.coldOpen.posterFrom (poster frame 180 untouched).
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { at, clamp, creep, ease, fonts, Ground, live, mix, Words } from '../../../kit';
import { Poster } from '../Poster';
import { T } from '../timeline';
import { WORLD } from '../world';
import {
  APP,
  AppIcon,
  AppWindow,
  DEPLOY_THREAD,
  ListRow,
  ReaderStage,
  ReaderThreadCard,
  Sidebar,
  initialSections,
  sidebarLayout,
  deployRow,
  launchRow,
  budgetRow,
  approvalRow,
  meetupRow,
  standupRow,
  LOOSE_INBOX,
  type ListRowData,
  type SidebarSection,
} from '../ui';

const LINE = 'Your inbox, sorted by what it means.';
const LINE_TOP = 88;
const S_POSTER = 806 / 670; // the poster's window height, so the handoff keeps the same top/bottom
const WIN_Y_END = 186;
const WIN_X_END = (1920 - APP.w * S_POSTER) / 2;
const S_PRE = 1.27;
const WIN_Y_PRE = 176;
const CHROME_H = 78;
const INBOX_HEAD_H = 42;
const BROWSER_PITCH = 46;
const WIPE_DUR = 36;
const CHROME_EXIT_DUR = 26;
const LIFT_DUR = 34;
const GATHER_START = T.coldOpen.chromeOut + 2;
const GATHER_DUR = 40;
const FADE_START = T.coldOpen.sidebarIn + 6;
const FADE_DUR = 34;
const ROWS_IN_START = T.coldOpen.sidebarIn + 10;
const ROWS_IN_DUR = 22;
const READER_IN_START = T.coldOpen.sidebarIn + 16;
const READER_IN_DUR = 40;
const REGROUP_DUR = 24;
const HEADER_IN_START = T.coldOpen.regroup + 12;
const HEADER_IN_DUR = 14;
const RESOLVE_START = T.coldOpen.regroup - 2;
const RESOLVE_DUR = T.coldOpen.posterFrom - RESOLVE_START;
const COUNT_START = { open: T.coldOpen.regroup + 8, waiting: T.coldOpen.regroup + 12, snoozed: T.coldOpen.regroup + 13, settled: T.coldOpen.regroup + 14 };
const COUNT_DUR = { open: 18, waiting: 14, snoozed: 13, settled: 12 };

const tickCount = (target: number, start: number, dur: number, f: number) =>
  Math.round(target * at(f, start, dur, ease.out));

const BrowserRow: React.FC<{ row: ListRowData }> = ({ row }) => (
  <div
    style={{
      height: BROWSER_PITCH,
      padding: '0 10px',
      boxSizing: 'border-box',
      display: 'grid',
      gridTemplateColumns: 'minmax(0, 1fr) auto',
      alignItems: 'center',
      gap: 12,
      background: '#ffffff',
      borderBottom: '1px solid #eceee8',
      fontFamily: fonts.inter,
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
      <span style={{ width: 5, height: 5, borderRadius: '50%', background: row.unread ? WORLD.ink : 'transparent', flex: 'none' }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
        <span
          style={{
            fontSize: 13,
            lineHeight: 1.35,
            fontWeight: row.unread ? 600 : 450,
            color: row.unread ? WORLD.ink : WORLD.inkSoft,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {row.subject}
        </span>
        <span
          style={{
            fontSize: 11,
            lineHeight: 1.35,
            fontWeight: row.unread ? 600 : 450,
            color: row.unread ? WORLD.inkSoft : WORLD.muted,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {row.from}
        </span>
      </div>
    </div>
    <span style={{ fontSize: 11, lineHeight: 1, color: WORLD.faint, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
      {row.date}
    </span>
  </div>
);

const BrowserChrome: React.FC<{ y: number }> = ({ y }) => (
  <div
    style={{
      position: 'absolute',
      left: 0,
      right: 0,
      top: 0,
      height: CHROME_H,
      transform: `translateY(${y}px)`,
      background: '#ffffff',
      fontFamily: fonts.inter,
      zIndex: 2,
    }}
  >
    {/* tab strip */}
    <div style={{ height: 38, background: '#e9ebee', display: 'flex', alignItems: 'flex-end', padding: '0 12px', gap: 10, boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, height: 28, flex: 'none' }}>
        {['#ff5f57', '#febc2e', '#28c840'].map((c) => (
          <span key={c} style={{ width: 9, height: 9, borderRadius: '50%', background: c }} />
        ))}
      </div>
      <div
        style={{
          height: 28,
          minWidth: 0,
          maxWidth: 280,
          padding: '0 10px',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          background: '#ffffff',
          borderRadius: '8px 8px 0 0',
          boxSizing: 'border-box',
        }}
      >
        <AppIcon name="mail" size={12} color={WORLD.muted} />
        <span style={{ fontSize: 11, color: '#3c4043', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          Inbox — mail.google.com
        </span>
        <AppIcon name="x" size={11} color={WORLD.muted} />
      </div>
      <span style={{ height: 28, display: 'grid', placeItems: 'center', flex: 'none' }}>
        <AppIcon name="plus" size={13} color={WORLD.muted} />
      </span>
    </div>
    {/* address bar */}
    <div
      style={{
        height: 40,
        padding: '0 12px',
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        background: '#ffffff',
        borderBottom: `1px solid ${WORLD.line}`,
        boxSizing: 'border-box',
      }}
    >
      <AppIcon name="arrowLeft" size={14} color={WORLD.muted} />
      <AppIcon name="arrowRight" size={14} color={WORLD.faint} />
      <AppIcon name="refresh" size={14} stroke={1.8} color={WORLD.muted} />
      <div
        style={{
          flex: 1,
          minWidth: 0,
          height: 26,
          padding: '0 12px',
          borderRadius: 999,
          background: '#f1f3f4',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          boxSizing: 'border-box',
        }}
      >
        <AppIcon name="lock" size={12} color={WORLD.muted} />
        <span style={{ fontSize: 12, color: WORLD.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          mail.google.com/mail/u/0/#inbox
        </span>
      </div>
      <AppIcon name="star" size={14} color={WORLD.muted} />
    </div>
  </div>
);

const BrowserLayer: React.FC<{ f: number }> = ({ f }) => {
  if (f >= FADE_START + FADE_DUR) return null;
  const chromeOut = at(f, T.coldOpen.chromeOut, CHROME_EXIT_DUR, ease.in);
  const lift = at(f, T.coldOpen.chromeOut, LIFT_DUR, ease.out);
  const gather = at(f, GATHER_START, GATHER_DUR, ease.inOut);
  const wipe = at(f, T.coldOpen.sidebarIn, WIPE_DUR, ease.inOut);
  const fade = at(f, FADE_START, FADE_DUR, ease.inOut);
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background: '#ffffff',
        transform: `translateX(${275 * wipe}px)`,
        opacity: 1 - fade,
        overflow: 'hidden',
      }}
    >
      <BrowserChrome y={-CHROME_H * chromeOut} />
      {/* inbox header */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: CHROME_H,
          transform: `translateY(${-CHROME_H * lift}px)`,
        }}
      >
        <div
          style={{
            height: INBOX_HEAD_H,
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: `1px solid ${WORLD.line}`,
            boxSizing: 'border-box',
            fontFamily: fonts.inter,
          }}
        >
          <span style={{ fontSize: 15, fontWeight: 600, color: WORLD.ink }}>Inbox</span>
          <span style={{ fontSize: 11, color: WORLD.muted }}>12 unread</span>
        </div>
        {/* loose rows: drift/scan at frame 0, then gather into one tilted pile */}
        {LOOSE_INBOX.map((row, i) => {
          const driftX = 7 * Math.sin((2 * Math.PI * f) / 74 + i * 1.9);
          const driftY = 1.4 * Math.sin((2 * Math.PI * f) / 96 + i * 1.3);
          const baseY = INBOX_HEAD_H + i * BROWSER_PITCH + driftY - CHROME_H * lift;
          const pileY = 128 + i * 15;
          const x = mix(gather, 24 + driftX, 24 + ((i % 3) - 1) * 18);
          const y = mix(gather, baseY, pileY);
          const rot = gather * (i % 2 ? 1 : -1) * (1.4 + (i % 3) * 0.7);
          const scale = mix(gather, 1, 0.95);
          return (
            <div
              key={row.id}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: 852,
                transform: `translate3d(${x}px, ${y}px, 0) rotate(${rot}deg) scale(${scale})`,
                transformOrigin: '50% 50%',
                zIndex: i,
                boxShadow: `0 10px 26px rgba(37,44,28,${0.08 * gather})`,
              }}
            >
              <BrowserRow row={row} />
            </div>
          );
        })}
        {/* soft scan band moving through the unsorted rows from frame 0 */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            height: 112,
            transform: `translateY(${330 + 235 * Math.sin((2 * Math.PI * f) / 96 + 0.7)}px)`,
            background: 'linear-gradient(180deg, rgba(26,26,26,0), rgba(26,26,26,0.045), rgba(26,26,26,0))',
            opacity: 1 - gather * 0.6,
            pointerEvents: 'none',
            zIndex: 20,
          }}
        />
      </div>
    </div>
  );
};

const ColdOpenBody: React.FC<{ f: number; from: number }> = ({ f, from }) => {
  const { fps } = useVideoConfig();
  // same live idle as Poster, so the handoff at f150 keeps the line and window plane moving continuously
  const idle = live(f, { fps, drift: 1.4, push: 0.006, roll: 0, seed: 7 });
  const push = creep(f, 0, T.coldOpen.regroup);
  const sPre = mix(push, S_PRE, 1.30);
  const res = at(f, RESOLVE_START, RESOLVE_DUR, ease.glide);
  const S = mix(res, sPre, S_POSTER);
  const xPre = (1920 - APP.w * sPre) / 2;
  const X = mix(res, xPre, WIN_X_END);
  const Y = mix(res, WIN_Y_PRE, WIN_Y_END);

  const wipe = at(f, T.coldOpen.sidebarIn, WIPE_DUR, ease.inOut);
  const headIn = at(f, HEADER_IN_START, HEADER_IN_DUR, ease.out);
  const readerIn = at(f, READER_IN_START, READER_IN_DUR, ease.out);

  const baseSections = initialSections();
  const layout = sidebarLayout(baseSections);

  const sections: SidebarSection[] = baseSections.map((s) => ({
    ...s,
    hideRows: true,
    headerOpacity: headIn,
    headerStyle: { transform: `translateY(${mix(headIn, 6, 0)}px)` },
    count: (() => {
      if (s.id === 'open') return tickCount(12, COUNT_START.open, COUNT_DUR.open, f);
      if (s.id === 'waiting') return tickCount(3, COUNT_START.waiting, COUNT_DUR.waiting, f);
      if (s.id === 'snoozed') return tickCount(2, COUNT_START.snoozed, COUNT_DUR.snoozed, f);
      return tickCount(8, COUNT_START.settled, COUNT_DUR.settled, f);
    })(),
  }));

  const rowDefs: ListRowData[] = [deployRow(), launchRow(), budgetRow(), approvalRow(), meetupRow(), standupRow()];
  const looseX = [-6, 7, -5, 6, -7, 5];
  const looseRot = [-2.2, 1.8, -1.4, 2.0, -1.8, 1.4];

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
          {/* statement on the ground, 8% clear of every edge */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: LINE_TOP, display: 'flex', justifyContent: 'center' }}>
            <Words
              text={LINE}
              start={T.coldOpen.line - from}
              arrive="rise"
              gap={3.5}
              dur={14}
              style={{ fontSize: 60, fontWeight: 520, letterSpacing: '-0.018em', lineHeight: 1.15, color: WORLD.ink }}
            />
          </div>

          <AppWindow
            scale={S}
            style={{ position: 'absolute', left: X, top: Y }}
            overlayZ={2}
            overlay={<BrowserLayer f={f} />}
            sidebar={
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: APP.sidebarW,
                  height: APP.h,
                  transform: `translateX(${mix(wipe, -APP.sidebarW, 0)}px)`,
                  boxShadow: wipe > 0.001 && wipe < 0.999 ? `${22 * (1 - wipe) + 6}px 0 38px rgba(0,0,0,${0.26 * Math.sin(Math.PI * wipe)})` : undefined,
                }}
              >
                <Sidebar
                  sections={sections}
                  scrollOverlay={
                    <>
                      {rowDefs.map((row, i) => {
                        const target = layout.rows[row.id];
                        const pIn = at(f, ROWS_IN_START + i * 3, ROWS_IN_DUR, ease.out);
                        // one shared progress for the regroup: staggered starts let the lower rows overtake the upper ones
                        const p = at(f, T.coldOpen.regroup, REGROUP_DUR, ease.out);
                        const x = mix(p, 24 + looseX[i], target.x) - 24 * (1 - pIn);
                        const y = mix(p, 104 + i * target.h, target.y);
                        const rot = mix(p, looseRot[i], 0);
                        const scale = mix(p, 0.98, 1);
                        const selected = row.id === 'deploy' && p > 0.82;
                        return (
                          <div
                            key={row.id}
                            style={{
                              position: 'absolute',
                              left: 0,
                              top: 0,
                              width: target.w,
                              transform: `translate3d(${x}px, ${y}px, 0) rotate(${rot}deg) scale(${scale})`,
                              transformOrigin: '50% 50%',
                              opacity: clamp(pIn * 1.7),
                              zIndex: 6 - i,
                            }}
                          >
                            <ListRow row={{ ...row, selected }} />
                          </div>
                        );
                      })}
                    </>
                  }
                />
              </div>
            }
          >
            {/* Mailsy reader card settles in behind the wiping sidebar */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                opacity: clamp(readerIn * 1.5),
                transform: `translateY(${mix(readerIn, 26, 0)}px) scale(${mix(readerIn, 0.97, 1)})`,
                transformOrigin: '50% 32%',
              }}
            >
              <ReaderStage>
                <ReaderThreadCard title={DEPLOY_THREAD.title} messages={DEPLOY_THREAD.messages} toolFocus="reply" />
              </ReaderStage>
            </div>
          </AppWindow>
        </div>
      </AbsoluteFill>
    </Ground>
  );
};

export const ColdOpen: React.FC<{ from?: number }> = ({ from = T.coldOpen.from }) => {
  const f = useCurrentFrame() + from;
  if (f >= T.coldOpen.posterFrom) return <Poster />;
  return <ColdOpenBody f={f} from={from} />;
};

export const coldOpenDuration = T.coldOpen.to - T.coldOpen.from;

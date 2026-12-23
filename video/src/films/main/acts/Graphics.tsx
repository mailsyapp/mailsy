// Act 5 — Graphics (0:28–0:33) · global frames 1680–1980.
//
// Three facts from the app, in one act on the world ground:
//  1. Folders flip instantly: src/renderer/src/lib/listCache.ts keeps folder / triage pages for 60 s
//     (LIST_CACHE_TTL_MS = 60_000) and App.tsx / useTriageLists skip the refetch on round trips, so
//     each folder tile flips to a cached page with a "0 requests" tag and "60 s cache".
//  2. Gmail is asked once: src/main/mail/resilience.ts runs every Gmail call through one shared
//     TokenBucket at 200 units/sec (QUOTA_UNITS_PER_SECOND = 200); the gauge holds flat at 200.
//  3. Duplicate calls collapse: src/main/mail/threadCache.ts returns the same threads.get promise
//     for the same thread within 5 s (WINDOW_MS = 5000, cost 20 units); three call cards merge to one.
//
// Line: "Folders flip instantly. Gmail is asked once." (T.graphics.line).
// Component pattern: `f = useCurrentFrame() + from` is the global film frame; kit pieces that read
// useCurrentFrame() themselves (Words, Odometer) get act-local starts, so the act renders the same
// standalone (`graphics`) and inside Film.tsx's <Sequence>.
import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import {
  at,
  Brand,
  clamp,
  ease,
  fonts,
  Ground,
  Icon,
  live,
  mix,
  Odometer,
  settle,
  softShadow,
  springAt,
  springs,
  Words,
} from '../../../kit';
import { T } from '../timeline';
import { WORLD } from '../world';

const LINE = 'Folders flip instantly. Gmail is asked once.';
const STAGE_Y = 585;
const CARD_SHADOW = `0 0 0 1px rgba(255,255,255,0.65) inset, ${WORLD.shadow}`;
const HERO_SHADOW = `0 0 0 1px rgba(255,255,255,0.65) inset, ${softShadow(4, WORLD.ground)}`;

type Folder = { name: string; icon: string; rows: string[] };
// Real Mailsy folder names and Lucide icons from src/renderer/src/components/FolderMenu.tsx.
const FOLDERS: Folder[] = [
  { name: 'Inbox', icon: 'Inbox', rows: ['Deploy window', 'Launch checklist', 'Q3 budget draft'] },
  { name: 'Sent', icon: 'Send', rows: ['Re: Deploy window', 'Thursday works', 'Rollback plan'] },
  { name: 'Labels', icon: 'Tag', rows: ['Launch checklist', 'Q3 budget draft', 'Weekend meetup photos'] },
  { name: 'All Mail', icon: 'Mail', rows: ['Deploy window', 'Budget approval needed by Friday', 'Standup notes'] },
];
const TILE = { w: 360, h: 320, gap: 32 };
const TILE_ROW_W = FOLDERS.length * TILE.w + (FOLDERS.length - 1) * TILE.gap;
const TILE_X = FOLDERS.map((_, i) => (1920 - TILE_ROW_W) / 2 + TILE.w / 2 + i * (TILE.w + TILE.gap));

const FolderTile: React.FC<{ folder: Folder; i: number; f: number; fps: number }> = ({ folder, i, f, fps }) => {
  // The row fans out of the centre card at the act start (the join from Compose's card), then the
  // four tiles gather into a stack while the gauge card rises over them.
  const pOut = at(f, T.graphics.from + i * 1.2, 22, ease.out);
  const rowX = mix(pOut, 960, TILE_X[i]!);
  const rowScale = mix(pOut, i === 0 ? 1.42 : 1.22, 1);
  const pStack = at(f, T.graphics.zeroTag + 8 + i * 1.2, 22, ease.inOut);
  const pShrink = settle(f, T.graphics.zeroTag + 8 + i * 1.2, 5);
  const x = mix(pStack, rowX, 960 + (i - 1.5) * 34);
  const y = mix(pStack, STAGE_Y, STAGE_Y + (i - 1.5) * 18);
  const rot = mix(pStack, 0, (i - 1.5) * 2.8);
  const scale = mix(pShrink, rowScale, 0.62);

  // Flip in sequence from T.graphics.tiles: front dark folder face → back cached page.
  const pFlip = at(f, T.graphics.tiles + i * 9, 16, ease.inOut);
  const angle = mix(pFlip, 0, 180);
  const lift = Math.sin(Math.PI * pFlip);

  // "0 requests" tags pop on all four flipped tiles at T.graphics.zeroTag.
  const tagStart = T.graphics.zeroTag + i;
  const tagP = springAt(f, fps, tagStart, springs.pop);
  const tagShown = f >= tagStart && tagP > 0.001;

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: TILE.w,
        height: TILE.h,
        perspective: 1400,
        zIndex: i === 0 ? 5 : i,
        transform: `translate3d(${x - TILE.w / 2}px, ${y - TILE.h / 2 - 10 * lift}px, 0) rotate(${rot}deg) scale(${scale * (1 + 0.05 * lift)})`,
        transformOrigin: '50% 50%',
      }}
    >
      <div style={{ position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `rotateY(${angle}deg)` }}>
        {/* front: dark folder tile, matching the monochrome sidebar */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            borderRadius: WORLD.radius.reader,
            background: WORLD.side.surface,
            border: `1px solid ${WORLD.side.line}`,
            boxShadow: `inset 0 1px 0 rgba(255,255,255,0.08), ${WORLD.shadow}`,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 22,
            boxSizing: 'border-box',
            color: WORLD.side.ink,
            fontFamily: fonts.inter,
          }}
        >
          <div
            style={{
              width: 92,
              height: 92,
              borderRadius: 22,
              background: 'rgba(255,255,255,0.06)',
              border: `1px solid ${WORLD.side.line}`,
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Icon name={folder.icon} size={42} color={WORLD.side.ink} stroke={1.7} />
          </div>
          <div style={{ fontSize: 44, fontWeight: 600, letterSpacing: '-0.018em', lineHeight: 1 }}>{folder.name}</div>
        </div>

        {/* back: the cached folder page, 60 s TTL, tagged 0 requests */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)',
            borderRadius: WORLD.radius.reader,
            background: WORLD.paper,
            border: `1px solid ${WORLD.line}`,
            boxShadow: CARD_SHADOW,
            boxSizing: 'border-box',
            padding: '24px 24px 0',
            color: WORLD.ink,
            fontFamily: fonts.inter,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: 38 }}>
            <Icon name={folder.icon} size={26} color={WORLD.inkSoft} stroke={1.9} />
            <span style={{ flex: 1, fontSize: 32, fontWeight: 600, letterSpacing: '-0.014em', whiteSpace: 'nowrap' }}>{folder.name}</span>
            <span style={{ fontSize: 28, fontWeight: 500, color: WORLD.muted, letterSpacing: '-0.005em', whiteSpace: 'nowrap' }}>60 s cache</span>
          </div>
          <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column' }}>
            {folder.rows.map((row, ri) => (
              <div
                key={row}
                style={{
                  height: 40,
                  display: 'flex',
                  alignItems: 'center',
                  fontSize: 28,
                  fontWeight: 500,
                  letterSpacing: '-0.012em',
                  color: WORLD.ink,
                  borderBottom: ri < folder.rows.length - 1 ? `1px solid ${WORLD.lineSoft}` : undefined,
                }}
              >
                <span style={{ minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{row}</span>
              </div>
            ))}
          </div>
          {tagShown && (
            <div style={{ position: 'absolute', left: 0, right: 0, bottom: 20, display: 'flex', justifyContent: 'center' }}>
              <div
                style={{
                  height: 58,
                  padding: '0 22px',
                  borderRadius: 999,
                  background: WORLD.side.bg,
                  color: WORLD.side.ink,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 9,
                  fontSize: 32,
                  fontWeight: 600,
                  letterSpacing: '-0.014em',
                  whiteSpace: 'nowrap',
                  boxShadow: softShadow(1, WORLD.ground),
                  transform: `scale(${tagP})`,
                  transformOrigin: '50% 60%',
                }}
              >
                <Icon name="Check" size={24} color={WORLD.side.ink} stroke={2.3} />
                0 requests
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const GaugeCard: React.FC<{ f: number; fps: number }> = ({ f, fps }) => {
  const W = 1180;
  const H = 540;
  if (f < T.graphics.gauge - 20) return null;
  const pIn = settle(f, T.graphics.gauge - 20, 7);
  const pOut = at(f, T.graphics.collapse - 28, 14, ease.in);
  const x = 960 - 1650 * pOut;
  const y = STAGE_Y + mix(pIn, 820, 0);
  const scale = mix(pIn, 0.96, 1);
  const idle = live(f, { fps, drift: 3, push: 0.004, roll: 0.015, start: T.graphics.gauge, seed: 12 });
  const draw = at(f, T.graphics.gauge + 2, 34, ease.out);
  const pulse = 0.5 + 0.5 * Math.sin((2 * Math.PI * (f - T.graphics.gauge)) / (fps * 1.2));

  const chartW = 1092;
  const plotL = 64;
  const plotR = chartW - 6;
  const plotT = 14;
  const plotB = 226;
  const plotMid = (plotT + plotB) / 2;
  const headX = plotL + (plotR - plotL) * draw;

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: W,
        height: H,
        zIndex: 20,
        transform: `translate3d(${x - W / 2}px, ${y - H / 2}px, 0) scale(${scale})`,
        transformOrigin: '50% 50%',
      }}
    >
      <div style={{ width: W, height: H, transform: idle.transform, transformOrigin: '50% 50%' }}>
        <div
          style={{
            width: '100%',
            height: '100%',
            boxSizing: 'border-box',
            padding: '40px 44px',
            background: WORLD.paper,
            border: `1px solid ${WORLD.line}`,
            borderRadius: WORLD.radius.reader,
            boxShadow: HERO_SHADOW,
            fontFamily: fonts.inter,
            color: WORLD.ink,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div style={{ height: 44, display: 'flex', alignItems: 'center', gap: 14 }}>
            <Brand name="gmail" size={42} />
            <span style={{ fontSize: 34, fontWeight: 520, letterSpacing: '-0.014em' }}>Gmail quota</span>
            <span style={{ flex: 1 }} />
            <span
              style={{
                height: 42,
                padding: '0 16px',
                borderRadius: 999,
                background: WORLD.fillAlt,
                color: WORLD.muted,
                display: 'inline-flex',
                alignItems: 'center',
                fontSize: 28,
                fontWeight: 520,
                letterSpacing: '-0.005em',
                whiteSpace: 'nowrap',
              }}
            >
              shared across calls
            </span>
          </div>

          <div style={{ marginTop: 16, display: 'flex', alignItems: 'flex-end', gap: 14 }}>
            <Odometer
              value={200}
              from={0}
              start={T.graphics.gauge - T.graphics.from}
              dur={24}
              style={{ fontFamily: fonts.inter, fontSize: 112, fontWeight: 600, letterSpacing: '-0.035em', color: WORLD.ink }}
            />
            <span style={{ fontSize: 42, fontWeight: 520, color: WORLD.muted, letterSpacing: '-0.012em', lineHeight: 1, marginBottom: 16 }}>
              units/sec
            </span>
          </div>

          <div style={{ position: 'relative', marginTop: 14, width: chartW, height: 246 }}>
            <span
              style={{
                position: 'absolute',
                left: 0,
                top: -4,
                width: 50,
                textAlign: 'right',
                fontSize: 28,
                fontWeight: 500,
                color: WORLD.muted,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              200
            </span>
            <span
              style={{
                position: 'absolute',
                left: 0,
                top: 208,
                width: 50,
                textAlign: 'right',
                fontSize: 28,
                fontWeight: 500,
                color: WORLD.muted,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              0
            </span>
            <svg width={chartW} height={246} style={{ position: 'absolute', left: 0, top: 0 }}>
              <line x1={plotL} x2={plotR} y1={plotB} y2={plotB} stroke={WORLD.line} strokeWidth={1.5} />
              <line x1={plotL} x2={plotR} y1={plotMid} y2={plotMid} stroke={WORLD.lineSoft} strokeWidth={1.5} />
              <line x1={plotL} x2={plotR} y1={plotT} y2={plotT} stroke={WORLD.lineStrong} strokeWidth={1.5} strokeDasharray="4 7" />
              {draw > 0 && <line x1={plotL} x2={headX} y1={plotT} y2={plotT} stroke={WORLD.ink} strokeWidth={4} strokeLinecap="round" />}
              {draw > 0 && <circle cx={headX} cy={plotT} r={11} fill={WORLD.paper} />}
              {draw > 0 && <circle cx={headX} cy={plotT} r={6.5 + 2.2 * pulse} fill={WORLD.ink} />}
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
};

const CallCardBody: React.FC<{ f: number; fps: number }> = ({ f, fps }) => {
  const contact = T.graphics.collapse + 22;
  const deduped = f >= contact;
  const pillP = springAt(f, fps, contact - 2, springs.pop);
  const reqP = at(f, contact, 10, ease.out);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        boxSizing: 'border-box',
        padding: '38px 40px',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: fonts.inter,
        color: WORLD.ink,
      }}
    >
      <div style={{ height: 48, display: 'flex', alignItems: 'center', gap: 14 }}>
        <Brand name="gmail" size={42} />
        <span style={{ fontSize: 40, fontWeight: 600, letterSpacing: '-0.018em' }}>threads.get</span>
        <span style={{ flex: 1 }} />
        <span
          style={{
            height: 42,
            padding: '0 16px',
            borderRadius: 999,
            background: WORLD.fillAlt,
            color: WORLD.inkSoft,
            display: 'inline-flex',
            alignItems: 'center',
            fontSize: 28,
            fontWeight: 520,
            whiteSpace: 'nowrap',
          }}
        >
          20 units
        </span>
      </div>
      <div style={{ marginTop: 20, height: 1, background: WORLD.line }} />
      <div style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div
            style={{
              width: 60,
              height: 60,
              borderRadius: 30,
              background: WORLD.side.bg,
              color: WORLD.side.ink,
              display: 'grid',
              placeItems: 'center',
              fontSize: 23,
              fontWeight: 600,
              flex: 'none',
            }}
          >
            AT
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
            <span style={{ fontSize: 40, fontWeight: 600, letterSpacing: '-0.016em', lineHeight: 1.12 }}>Deploy window</span>
            <span style={{ fontSize: 30, fontWeight: 450, color: WORLD.muted, lineHeight: 1.15 }}>Alan Turing</span>
          </div>
        </div>
      </div>
      <div style={{ height: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        {deduped ? (
          <div
            style={{
              height: 56,
              padding: '0 22px',
              borderRadius: 999,
              background: WORLD.side.bg,
              color: WORLD.side.ink,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 9,
              fontSize: 32,
              fontWeight: 600,
              letterSpacing: '-0.014em',
              whiteSpace: 'nowrap',
              boxShadow: softShadow(1, WORLD.ground),
              transform: `scale(${pillP})`,
              transformOrigin: '0% 60%',
              opacity: clamp(pillP * 6),
            }}
          >
            <Icon name="Timer" size={24} color={WORLD.side.ink} stroke={2} />
            5 s dedupe
          </div>
        ) : (
          <div
            style={{
              height: 56,
              padding: '0 22px',
              borderRadius: 999,
              background: WORLD.fillAlt,
              color: WORLD.inkSoft,
              display: 'inline-flex',
              alignItems: 'center',
              fontSize: 30,
              fontWeight: 520,
              letterSpacing: '-0.008em',
              whiteSpace: 'nowrap',
            }}
          >
            same thread
          </div>
        )}
        {deduped && (
          <span style={{ fontSize: 38, fontWeight: 600, letterSpacing: '-0.014em', color: WORLD.ink, transform: `translateY(${mix(reqP, 12, 0)}px)` }}>
            1 request
          </span>
        )}
      </div>
    </div>
  );
};

const CallCards: React.FC<{ f: number; fps: number }> = ({ f, fps }) => {
  const W = 900;
  const H = 420;
  if (f < T.graphics.collapse - 24) return null;
  const frontIn = settle(f, T.graphics.collapse - 24, 5);
  const frontY = STAGE_Y + mix(frontIn, 820, 0);
  const contact = T.graphics.collapse + 22;
  const land = settle(f, contact, 4);
  const landTail = settle(f, contact + 12, 6);
  const dip = 7 * (land - landTail);
  const idle = live(f, { fps, drift: 3, push: 0.004, roll: 0.02, start: T.graphics.collapse, seed: 13 });

  const cardStyle = (x: number, y: number, rot: number, scale: number, z: number, key: string) => (
    <div
      key={key}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: W,
        height: H,
        zIndex: z,
        borderRadius: WORLD.radius.reader,
        background: WORLD.paper,
        border: `1px solid ${WORLD.line}`,
        boxShadow: HERO_SHADOW,
        overflow: 'hidden',
        transform: `translate3d(${x - W / 2}px, ${y - H / 2}px, 0) rotate(${rot}deg) scale(${scale})`,
        transformOrigin: '50% 50%',
      }}
    >
      <CallCardBody f={f} fps={fps} />
    </div>
  );

  const backs = [
    { dx: -340, dy: 25, rot: -5, fanDelay: 2, collapseDelay: 0, z: 1 },
    { dx: 340, dy: 25, rot: 5, fanDelay: 3, collapseDelay: 2, z: 2 },
  ].map((b, i) => {
    const pFan = at(f, T.graphics.collapse - 16 + b.fanDelay, 13, ease.out);
    const pCollapse = at(f, T.graphics.collapse + b.collapseDelay, 22, ease.inOut);
    const fanX = 960 + b.dx;
    const fanY = STAGE_Y + b.dy;
    const arriveX = mix(pFan, 960, fanX);
    const arriveY = frontY + mix(pFan, 0, b.dy);
    const arriveRot = mix(pFan, 0, b.rot);
    const arriveScale = mix(pFan, 1, 0.92);
    const x = mix(pCollapse, arriveX, 960);
    const y = mix(pCollapse, arriveY, STAGE_Y + dip);
    const rot = mix(pCollapse, arriveRot, 0);
    const scale = mix(pCollapse, arriveScale, 1);
    return cardStyle(x, y, rot, scale, b.z, `call-back-${i}`);
  });

  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 30, transform: idle.transform, transformOrigin: '50% 54%' }}>
      {backs}
      {cardStyle(960, frontY + dip, 0, 1, 3, 'call-front')}
    </div>
  );
};

export const Graphics: React.FC<{ from?: number }> = ({ from = T.graphics.from }) => {
  const f = useCurrentFrame() + from;
  const { fps } = useVideoConfig();

  const lineIdle = live(f, { fps, drift: 1.6, push: 0.002, roll: 0.02, start: T.graphics.line, seed: 21 });
  const tilesIdle = live(f, { fps, drift: 3, push: 0.004, roll: 0.02, start: T.graphics.from, seed: 11 });

  return (
    <Ground color={WORLD.ground}>
      {/* stage: everything below the line */}
      <div style={{ position: 'absolute', inset: 0 }}>
        {f < T.graphics.gauge + 24 && (
          <div style={{ position: 'absolute', inset: 0, transform: tilesIdle.transform, transformOrigin: '50% 56%' }}>
            {FOLDERS.map((folder, i) => (
              <FolderTile key={folder.name} folder={folder} i={i} f={f} fps={fps} />
            ))}
          </div>
        )}
        <GaugeCard f={f} fps={fps} />
        <CallCards f={f} fps={fps} />
      </div>

      {/* the claim line sits on the ground, clear of the 8 % margin */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 96, zIndex: 50, display: 'flex', justifyContent: 'center' }}>
        <div style={{ transform: lineIdle.transform, transformOrigin: '50% 50%' }}>
          <Words
            text={LINE}
            start={T.graphics.line - T.graphics.from}
            arrive="cut"
            gap={2.8}
            style={{
              fontFamily: fonts.inter,
              fontSize: 60,
              fontWeight: 520,
              letterSpacing: '-0.018em',
              lineHeight: 1.15,
              color: WORLD.ink,
            }}
          />
        </div>
      </div>
    </Ground>
  );
};
export const graphicsDuration = T.graphics.to - T.graphics.from;

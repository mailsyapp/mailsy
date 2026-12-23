// Act 5 — Native (0:28–0:35) · global frames 1680–2100.
// The Compose window is carried into the Mailsy desktop window (WindowArrival morph, f1680–1732)
// on the world ground under the line; macOS, Windows and Linux marks arrive beneath it; the dark
// sidebar plane detaches into a keychain lock that closes on the Google refresh token; the window
// returns for AGPL-3.0-only. The window stays on screen into Close.
// Line: "A real desktop app. Open source. Yours." (T.native.line).
import React from 'react';
import { AbsoluteFill, Easing, useCurrentFrame } from 'remotion';
import {
  at,
  Brand,
  clamp,
  ease,
  fonts,
  Ground,
  Icon,
  lerpBox,
  live,
  mix,
  settle,
  softShadow,
  useTextLayout,
  Words,
} from '../../../kit';
import { APP } from '../ui';
import { T } from '../timeline';
import { WORLD } from '../world';
import { ComposeWindowInterior, composeWindowBox } from './Compose';

export const WIN = { x: 320, y: 204, w: 1280, h: 636 };
const TITLE_H = 42;
const SIDEBAR_W = 360;
const CONTENT_Y = WIN.y + TITLE_H;
const CONTENT_H = WIN.h - TITLE_H;
const READER_X = WIN.x + SIDEBAR_W;
const READER_W = WIN.w - SIDEBAR_W;
const SIDEBAR_BOX = { x: WIN.x + SIDEBAR_W / 2, y: CONTENT_Y + CONTENT_H / 2, w: SIDEBAR_W, h: CONTENT_H };
const LOCK_BOX = { x: 960, y: 560, w: 560, h: 420 };

export const LINE_TOP = 88;
export const LINE_STYLE: React.CSSProperties = {
  fontFamily: fonts.inter,
  fontSize: 60,
  fontWeight: 520,
  letterSpacing: '-0.018em',
  lineHeight: 1.15,
  color: WORLD.ink,
  whiteSpace: 'nowrap',
};

/** Idle shared by Native and Close so the window is continuous across the 2100 cut.
 *  The base idle starts at T.native.window; an extra slow push starts as the window returns at
 *  T.native.license - 26 so the license and claim holds keep moving (~1.6 %/s extra, ~11 % by the lockup). */
const WINDOW_PUSH_START = T.native.license - 26;
const windowIdle = (f: number) => {
  const base = live(f, { fps: T.fps, drift: 2, push: 0.003, roll: 0.03, start: T.native.window, seed: 11 });
  const licensePush = Math.exp(0.016 * Math.max(0, (f - WINDOW_PUSH_START) / T.fps));
  const scale = base.scale * licensePush;
  // Drift and roll ease in from the landing at T.native.window, so the arrival lands at rest.
  const settleIn = clamp((f - T.native.window) / 24);
  const x = base.x * settleIn;
  const y = base.y * settleIn;
  const rotate = base.rotate * settleIn;
  return {
    ...base,
    x,
    y,
    rotate,
    scale,
    transform: `translate3d(${x}px, ${y}px, 0) scale(${scale}) rotate(${rotate}deg)`,
  };
};

const WIPE_CURVE = Easing.bezier(0.45, 0, 0.55, 1);

/**
 * Handoff from Compose, in two phases on the same window frame:
 *  1. 1680–T.native.window: the Compose window reflows from its 900×670 app box into the desktop
 *     window's 1280×636 box (sidebar, rows and reader-empty reflowing, no crop or distortion).
 *  2. T.native.window–T.native.window+28: inside the matched frame, the content wipes left to
 *     right from Compose's interior to the Mailsy desktop window, landing at rest.
 */
const WindowArrival: React.FC<{ f: number; resizeEnd: number; end: number }> = ({ f, resizeEnd, end }) => {
  const start = T.native.from;
  if (f < resizeEnd) {
    const p = ease.inOut(clamp((f - start) / Math.max(1, resizeEnd - start)));
    const A = composeWindowBox(start);
    const camScale = A.w / APP.w;
    const left = mix(p, A.x - A.w / 2, WIN.x);
    const top = mix(p, A.y - A.h / 2, WIN.y);
    const w = mix(p, A.w, WIN.w);
    const h = mix(p, A.h, WIN.h);
    const s = mix(p, camScale, 1);
    const lw = w / s;
    const lh = h / s;
    const sw = mix(p, APP.sidebarW, SIDEBAR_W);
    const borderW = mix(p, 1, 0);
    const shadow = `${p > 0.001 ? `0 0 0 ${p.toFixed(3)}px ${WORLD.line}, ` : ''}${
      p < 0.999 ? `0 0 0 1px rgba(255,255,255,${(0.65 * (1 - p)).toFixed(3)}) inset, ` : ''
    }${softShadow(mix(p, 4, 5), WORLD.ground)}`;
    return (
      <div
        style={{
          position: 'absolute',
          left,
          top,
          width: w,
          height: h,
          borderRadius: 22,
          border: `${borderW.toFixed(3)}px solid ${WORLD.line}`,
          boxSizing: 'border-box',
          background: WORLD.paper,
          boxShadow: shadow,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: lw,
            height: lh,
            transformOrigin: '0 0',
            transform: `scale(${s})`,
          }}
        >
          <ComposeWindowInterior f={f} width={lw} height={lh} sidebarWidth={sw} />
        </div>
      </div>
    );
  }
  const p = clamp((f - resizeEnd) / Math.max(1, end - resizeEnd));
  const wipeQ = WIPE_CURVE(clamp(p / 0.92));
  const lead = 20;
  const edge = mix(wipeQ, -lead, 100 + lead);
  const wipeMask =
    edge - lead >= 99.9
      ? undefined
      : `linear-gradient(90deg, #000 ${Math.max(0, edge - lead).toFixed(2)}%, transparent ${Math.max(0, edge).toFixed(2)}%)`;
  return (
    <AbsoluteFill style={{ transform: windowIdle(f).transform, transformOrigin: '50% 55%' }}>
      <div
        style={{
          position: 'absolute',
          left: WIN.x,
          top: WIN.y,
          width: WIN.w,
          height: WIN.h,
          borderRadius: 22,
          background: WORLD.paper,
          boxShadow: `0 0 0 1px ${WORLD.line}, ${softShadow(5, WORLD.ground)}`,
          overflow: 'hidden',
          isolation: 'isolate',
        }}
      >
        {wipeQ < 1 && (
          <div style={{ position: 'absolute', inset: 0, isolation: 'isolate' }}>
            <ComposeWindowInterior f={f} width={WIN.w} height={WIN.h} sidebarWidth={SIDEBAR_W} />
          </div>
        )}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            isolation: 'isolate',
            WebkitMaskImage: wipeMask,
            maskImage: wipeMask,
          }}
        >
          <div style={{ position: 'absolute', left: -WIN.x, top: -WIN.y, width: T.width, height: T.height }}>
            <MailsyWindow f={f} motion={false} />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

export type WindowKeyState = {
  /** 0 window, 1 keychain lock body (the dark sidebar plane morphing). */
  morph: number;
  /** 0 window assembled, 1 title bar + reader off-frame. */
  readerOut: number;
  sidebarOn: boolean;
  /** 0 token below the lock face, 1 seated. */
  token: number;
  /** 0 shackle open, 1 closed. */
  shackleClose: number;
  /** 0 shackle behind the body, 1 risen above it. */
  shackleRise: number;
  /** Soft accent light on the seated token. */
  glow: number;
  /** Top-lit rim on the lock body. */
  lockRim: number;
};

const REST_KEY: WindowKeyState = {
  morph: 0,
  readerOut: 0,
  sidebarOn: true,
  token: 0,
  shackleClose: 1,
  shackleRise: 0,
  glow: 0,
  lockRim: 0,
};

// Demo cast only: Ada Lovelace, Alan Turing, Grace Hopper, Morgan Vale, Ivy Everett — all @example.com.
type MailRow = { subject: string; from: string; snippet: string; date: string; unread?: boolean; selected?: boolean };
const OPEN_ROWS: MailRow[] = [
  { subject: 'Deploy window', from: 'Alan Turing', snippet: 'Thursday works. Locking it in.', date: '9:00 AM', unread: true, selected: true },
  { subject: 'Launch checklist', from: 'Ada Lovelace', snippet: 'Final review before Friday.', date: 'Mon', unread: true },
];
const BOTTOM_SECTIONS: Array<{ name: string; count: number; icon: string; row: MailRow }> = [
  { name: 'Waiting', count: 3, icon: 'Send', row: { subject: 'Budget approval', from: 'Morgan Vale', snippet: 'Q3 numbers need your sign-off.', date: 'Fri' } },
  { name: 'Snoozed', count: 2, icon: 'AlarmClock', row: { subject: 'Weekend meetup photos', from: 'Ivy Everett', snippet: 'Shots from Saturday.', date: 'Tue 9:00 AM' } },
  { name: 'Settled', count: 8, icon: 'Check', row: { subject: 'Standup notes', from: 'Ada Lovelace', snippet: 'Agenda for Friday.', date: 'Sun' } },
];

const S = WORLD.side;

const SidebarRow: React.FC<{ row: MailRow; pulse: number }> = ({ row, pulse }) => {
  const unread = !!row.unread;
  return (
    <div
      style={{
        position: 'relative',
        height: 58,
        padding: '0 8px 0 16px',
        borderRadius: 8,
        background: row.selected ? S.active : 'transparent',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}
    >
      {unread && (
        <span
          style={{
            position: 'absolute',
            left: 5,
            top: 26,
            width: 5,
            height: 5,
            borderRadius: 3,
            background: row.selected ? S.ink : S.inkSoft,
            opacity: row.selected ? pulse : 1,
          }}
        />
      )}
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
        <span
          style={{
            flex: 1,
            minWidth: 0,
            fontSize: 19,
            lineHeight: 1.14,
            fontWeight: unread ? 600 : 450,
            color: unread ? S.ink : S.inkSoft,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            letterSpacing: '-0.005em',
          }}
        >
          {row.subject}
        </span>
        <span style={{ flex: 'none', fontSize: 14, lineHeight: 1.14, color: S.muted, fontVariantNumeric: 'tabular-nums' }}>{row.date}</span>
      </div>
      <span style={{ fontSize: 14.5, lineHeight: 1.16, color: row.selected ? S.inkSoft : S.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {row.from}
      </span>
      <span style={{ fontSize: 14.5, lineHeight: 1.16, color: S.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{row.snippet}</span>
    </div>
  );
};

const SidebarSection: React.FC<{ name: string; count: number; icon: string; rows: MailRow[]; pulse: number }> = ({ name, count, icon, rows, pulse }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
    <div style={{ height: 26, display: 'flex', alignItems: 'center', gap: 6, padding: '0 6px', color: S.inkSoft }}>
      <Icon name="ChevronDown" size={13} color={S.muted} stroke={2} />
      <Icon name={icon} size={14} color={S.muted} stroke={2} />
      <span style={{ flex: 1, fontSize: 18, fontWeight: 600, letterSpacing: '-0.005em' }}>{name}</span>
      <span style={{ fontSize: 16, fontWeight: 450, color: S.muted, fontVariantNumeric: 'tabular-nums' }}>{count}</span>
    </div>
    {rows.map((row) => (
      <SidebarRow key={row.subject} row={row} pulse={pulse} />
    ))}
  </div>
);

const Sidebar: React.FC<{ pulse: number }> = ({ pulse }) => (
  <div style={{ width: '100%', height: '100%', color: S.ink, display: 'flex', flexDirection: 'column', boxSizing: 'border-box' }}>
    <div style={{ height: 56, flex: 'none', padding: '0 12px', display: 'flex', alignItems: 'center', gap: 8, borderBottom: `1px solid ${S.line}`, boxSizing: 'border-box' }}>
      <div style={{ flex: 1, height: 40, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px', borderRadius: 10, background: S.lineSoft, border: `1px solid ${S.line}`, boxSizing: 'border-box' }}>
        <Icon name="Search" size={17} color={S.muted} stroke={1.9} />
        <span style={{ fontSize: 18, color: S.muted, whiteSpace: 'nowrap' }}>Search emails…</span>
      </div>
      <div style={{ width: 34, height: 34, flex: 'none', display: 'grid', placeItems: 'center', borderRadius: 8 }}>
        <Icon name="RefreshCw" size={17} color={S.muted} stroke={1.9} />
      </div>
      <div style={{ width: 38, height: 38, flex: 'none', display: 'grid', placeItems: 'center', borderRadius: 9, background: S.ink, color: S.bg }}>
        <Icon name="SquarePen" size={18} color={S.bg} stroke={2} />
      </div>
    </div>

    <div style={{ flex: 1, minHeight: 0, padding: '10px 10px 8px', display: 'flex', flexDirection: 'column', boxSizing: 'border-box' }}>
      <SidebarSection name="Open" count={12} icon="Circle" rows={OPEN_ROWS} pulse={pulse} />
      <div style={{ flex: 1 }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {BOTTOM_SECTIONS.map((sec) => (
          <SidebarSection key={sec.name} name={sec.name} count={sec.count} icon={sec.icon} rows={[sec.row]} pulse={pulse} />
        ))}
      </div>
    </div>

    <div style={{ height: 38, flex: 'none', padding: '0 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: `1px solid ${S.line}`, color: S.muted, fontSize: 16, boxSizing: 'border-box' }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <Icon name="Folder" size={15} color={S.muted} stroke={1.9} />
        Folders
        <Icon name="ChevronDown" size={12} color={S.muted} stroke={2} />
      </span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <Icon name="LogOut" size={15} color={S.muted} stroke={1.9} />
        Sign out
      </span>
    </div>
  </div>
);

const ToolButton: React.FC<{ icon: string; label: string; focused?: boolean }> = ({ icon, label, focused }) => (
  <div
    style={{
      height: 36,
      padding: '0 10px',
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      borderRadius: 8,
      background: WORLD.fill,
      border: `1px solid ${focused ? WORLD.accent : WORLD.line}`,
      boxShadow: focused ? `0 0 0 2px ${WORLD.accentSoft}` : undefined,
      color: focused ? WORLD.accent : WORLD.inkSoft,
      fontSize: 16,
      fontWeight: 500,
      whiteSpace: 'nowrap',
    }}
  >
    <Icon name={icon} size={16} color={focused ? WORLD.accent : WORLD.inkSoft} stroke={1.9} />
    {label}
  </div>
);

const Message: React.FC<{ who: string; meta: string; children: React.ReactNode }> = ({ who, meta, children }) => (
  <div style={{ background: WORLD.fill, border: `1px solid ${WORLD.lineSoft}`, borderRadius: 12, padding: '10px 16px 12px' }}>
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
      <span style={{ fontSize: 17, fontWeight: 600, color: WORLD.ink }}>{who}</span>
      <span style={{ fontSize: 15, color: WORLD.muted }}>{meta}</span>
    </div>
    <div style={{ marginTop: 4, fontSize: 21, lineHeight: 1.42, color: WORLD.ink, letterSpacing: '-0.006em' }}>{children}</div>
  </div>
);

const Reader: React.FC = () => (
  <div style={{ position: 'absolute', inset: 0, padding: 20, boxSizing: 'border-box', display: 'flex' }}>
    <div
      style={{
        flex: 1,
        minWidth: 0,
        background: WORLD.paper,
        border: `1px solid ${WORLD.line}`,
        borderRadius: WORLD.radius.reader,
        boxShadow: '0 2px 4px #252c1c08, 0 16px 44px #252c1c0c',
        padding: '20px 26px 18px',
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ paddingBottom: 12, borderBottom: `1px solid ${WORLD.line}` }}>
        <div style={{ fontSize: 36, fontWeight: 600, letterSpacing: '-0.022em', lineHeight: 1.1, color: WORLD.ink }}>Deploy window</div>
        <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 34, height: 34, borderRadius: 17, background: WORLD.tooltip, color: '#fff', display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 600, flex: 'none' }}>AT</div>
          <span style={{ fontSize: 19, fontWeight: 600, color: WORLD.ink }}>Alan Turing</span>
          <span style={{ fontSize: 16, color: WORLD.muted }}>alan@example.com</span>
          <span style={{ flex: 1 }} />
          <span style={{ fontSize: 16, color: WORLD.muted, fontVariantNumeric: 'tabular-nums' }}>Sun, 11 Oct · 9:00 AM</span>
        </div>
      </div>

      <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <Message who="Alan Turing" meta="to me">
          Can we move the deploy window to Thursday? The{' '}
          <span style={{ color: WORLD.accent, textDecoration: 'underline', textDecorationColor: WORLD.accent, textUnderlineOffset: 3 }}>release checklist</span>{' '}
          is signed off and the rollback plan is in place.
        </Message>
        <Message who="You" meta="me@example.com">
          Thursday works. Locking it in.
        </Message>
      </div>

      <div style={{ flex: 1 }} />

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        <ToolButton icon="Reply" label="Reply" focused />
        <ToolButton icon="ReplyAll" label="Reply all" />
        <ToolButton icon="Forward" label="Forward" />
        <ToolButton icon="Archive" label="Archive" />
        <ToolButton icon="Trash2" label="Delete" />
      </div>
    </div>
  </div>
);

/**
 * The Mailsy desktop window, shared by Native and Close so both acts draw the same object at the
 * 2100 cut. The dark sidebar is its own plane: with `keyState.morph` it detaches and becomes the
 * keychain lock body; at rest (REST_KEY) it is the ordinary window.
 */
export const MailsyWindow: React.FC<{ f: number; keyState?: WindowKeyState; motion?: boolean }> = ({
  f,
  keyState = REST_KEY,
  motion = true,
}) => {
  const { morph, readerOut, sidebarOn, token, shackleClose, shackleRise, glow, lockRim } = keyState;
  const idle = windowIdle(f);
  const pulse = 0.82 + 0.18 * Math.sin((2 * Math.PI * f) / (T.fps * 1.6));
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const box = lerpBox(morph, SIDEBAR_BOX, LOCK_BOX);
  const rTL = mix(morph, 0, 72);
  const rTR = mix(morph, 0, 72);
  const rBR = mix(morph, 0, 72);
  const rBL = mix(morph, 22, 72);
  const radius = `${rTL}px ${rTR}px ${rBR}px ${rBL}px`;
  const readerT = `translate(${mix(readerOut, 0, 1650)}px, ${mix(readerOut, 0, 520)}px) scale(${mix(readerOut, 1, 0.45)})`;
  const readerOrigin = `${WIN.x + WIN.w / 2}px ${WIN.y + WIN.h / 2}px`;
  const tokenY = mix(token, 430, 0);
  const shackleOpen = mix(1 - shackleClose, 0, 30);
  const shackleY = mix(1 - shackleRise, 0, 170);
  const ring =
    glow > 0.01
      ? `, 0 0 0 ${(2.2 * glow).toFixed(2)}px ${WORLD.accent}, 0 0 ${(38 * glow).toFixed(1)}px rgba(26,115,232,${(0.55 * glow).toFixed(3)})`
      : '';

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        transform: motion ? idle.transform : undefined,
        transformOrigin: '50% 55%',
      }}
    >
      {/* window backing, title bar and reading pane: leave together when the sidebar peels into the lock */}
      <div style={{ position: 'absolute', inset: 0, transform: readerT, transformOrigin: readerOrigin }}>
        <div
          style={{
            position: 'absolute',
            left: WIN.x,
            top: WIN.y,
            width: WIN.w,
            height: WIN.h,
            borderRadius: 22,
            background: WORLD.paper,
            boxShadow: `0 0 0 1px ${WORLD.line}, ${softShadow(5, WORLD.ground)}`,
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: WIN.x,
            top: WIN.y,
            width: WIN.w,
            height: TITLE_H,
            borderRadius: '22px 22px 0 0',
            background: '#ffffff',
            borderBottom: `1px solid ${WORLD.line}`,
            boxSizing: 'border-box',
            display: 'flex',
            alignItems: 'center',
            padding: '0 18px',
            gap: 8,
          }}
        >
          {['#FF5F57', '#FEBC2E', '#28C840'].map((c) => (
            <div key={c} style={{ width: 12, height: 12, borderRadius: 6, background: c }} />
          ))}
          <div style={{ position: 'absolute', left: 0, right: 0, textAlign: 'center', fontSize: 17, fontWeight: 500, color: WORLD.muted, letterSpacing: '-0.005em', pointerEvents: 'none' }}>Mailsy</div>
        </div>
        <div
          style={{
            position: 'absolute',
            left: READER_X,
            top: CONTENT_Y,
            width: READER_W,
            height: CONTENT_H,
            borderRadius: '0 0 22px 0',
            overflow: 'hidden',
            background: WORLD.ground,
          }}
        >
          <Reader />
        </div>
      </div>

      {/* shackle, drawn behind the lock body so its legs seat into the body */}
      {morph > 0.86 && (
        <svg
          width={1920}
          height={1080}
          viewBox="0 0 1920 1080"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            overflow: 'visible',
            transformOrigin: '1065px 350px',
            transform: `translateY(${shackleY}px) rotate(${shackleOpen}deg)`,
          }}
        >
          <defs>
            <linearGradient id={`sh${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E7EBF0" />
              <stop offset="48%" stopColor="#B7C0CB" />
              <stop offset="100%" stopColor="#7E8895" />
            </linearGradient>
          </defs>
          <path d="M 855 450 L 855 350 C 855 218 1065 218 1065 350 L 1065 450" fill="none" stroke="#5F6874" strokeWidth={54} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 855 450 L 855 350 C 855 218 1065 218 1065 350 L 1065 450" fill="none" stroke={`url(#sh${uid})`} strokeWidth={40} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}

      {/* the dark sidebar plane: becomes the keychain lock body */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: box.w,
          height: box.h,
          borderRadius: radius,
          background: S.bg,
          overflow: 'hidden',
          transform: `translate(${box.x - box.w / 2}px, ${box.y - box.h / 2}px)`,
          boxShadow: `inset -1px 0 0 rgba(255,255,255,${(0.1 * (1 - clamp(morph * 5))).toFixed(3)})`,
        }}
      >
        {/* top-lit lock body rim */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 'inherit',
            background: 'linear-gradient(155deg, rgba(255,255,255,0.085) 0%, rgba(255,255,255,0.02) 34%, transparent 62%)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14), inset 0 0 0 1px rgba(255,255,255,0.08)',
            opacity: lockRim,
          }}
        />
        {/* soft accent light when the token is locked */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: 500,
            height: 500,
            marginLeft: -250,
            marginTop: -250,
            borderRadius: '50%',
            background: `radial-gradient(circle, rgba(26,115,232,${(0.42 * glow).toFixed(3)}) 0%, rgba(26,115,232,0) 66%)`,
            opacity: glow > 0.001 ? 1 : 0,
            pointerEvents: 'none',
          }}
        />
        {/* token slot + Google refresh token card, rising into the lock face */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            transform: `translate(-50%, -50%) translateY(${tokenY}px)`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              width: 480,
              height: 176,
              borderRadius: 28,
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.08)',
              boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.38)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxSizing: 'border-box',
            }}
          >
            <div
              style={{
                width: 424,
                height: 132,
                borderRadius: 22,
                background: '#ffffff',
                boxShadow: `${softShadow(2, '#141414')}${ring}`,
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                padding: '0 20px',
                boxSizing: 'border-box',
              }}
            >
              <div style={{ width: 54, height: 54, borderRadius: 16, background: WORLD.accentSoft, display: 'grid', placeItems: 'center', flex: 'none' }}>
                <Icon name="KeyRound" size={27} color={WORLD.accent} stroke={2} />
              </div>
              <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontFamily: fonts.inter, fontSize: 25, fontWeight: 600, letterSpacing: '-0.012em', lineHeight: 1.15, color: WORLD.ink, whiteSpace: 'nowrap' }}>Google refresh token</span>
                <span style={{ fontFamily: fonts.inter, fontSize: 17, letterSpacing: '0.16em', color: WORLD.muted, lineHeight: 1, marginTop: 6, whiteSpace: 'nowrap' }}>••••••••••••••••</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* soft shadow under the detached lock body */}
      {morph > 0.001 && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: box.w,
            height: box.h,
            borderRadius: radius,
            transform: `translate(${box.x - box.w / 2}px, ${box.y - box.h / 2}px)`,
            boxShadow: softShadow(6, WORLD.ground),
            opacity: clamp(morph * 3),
            pointerEvents: 'none',
          }}
        />
      )}

      {/* sidebar content, clipped to the sidebar box */}
      {sidebarOn && (
        <div
          style={{
            position: 'absolute',
            left: WIN.x,
            top: CONTENT_Y,
            width: SIDEBAR_W,
            height: CONTENT_H,
            overflow: 'hidden',
            borderRadius: '0 0 0 22px',
          }}
        >
          <Sidebar pulse={pulse} />
        </div>
      )}
    </div>
  );
};

const PLATFORMS = [
  { mark: 'apple', name: 'macOS', detail: 'Apple Silicon and Intel', offset: 8 },
  { mark: 'windows', name: 'Windows', detail: 'Installer', offset: 28 },
  { mark: 'linux', name: 'Linux', detail: 'AppImage and deb', offset: 48 },
];

export const Native: React.FC<{ from?: number }> = ({ from = T.native.from }) => {
  const f = useCurrentFrame() + from;
  const N = T.native;
  // kit components (Words) read the sequence-local frame; act logic above runs on global f
  const local = (g: number) => g - from;

  // the Compose window reflows into the desktop window by N.window, then its content wipes in
  const arrivalEnd = N.window + 28;

  // keychain beat: the sidebar plane detaches into the lock, the rest of the window leaves in
  // step, and the window reassembles just before the license line lands at N.license
  const outStart = N.license - 26;
  const kIn = at(f, N.keychain, 18, ease.inOut);
  const kOut = at(f, outStart, 20, ease.inOut);
  const morph = kIn * (1 - kOut);
  const readerOut = f < outStart ? at(f, N.keychain, 16, ease.inOut) : 1 - at(f, outStart, 20, ease.inOut);
  const sidebarOn = f < N.keychain || f >= outStart + 18;
  const token = f < outStart ? settle(f, N.keychain + 12, 7) : 1 - at(f, outStart, 10, ease.in);
  const shackleClose = f < outStart ? settle(f, N.keychain + 16, 6) : 1 - at(f, outStart, 10, ease.out);
  const shackleRise = f < outStart ? at(f, N.keychain + 12, 10, ease.out) : 1 - at(f, outStart, 10, ease.in);
  const glow = at(f, N.keychain + 34, 12, ease.out) * (1 - at(f, outStart - 4, 14, ease.in));
  const lockRim = clamp((morph - 0.55) / 0.4);
  const keyState: WindowKeyState = { morph, readerOut, sidebarOn, token, shackleClose, shackleRise, glow, lockRim };

  // platform row rises in as the marks land, then exits down as the lock takes over
  const platIn = at(f, N.platforms + PLATFORMS[0].offset, 30, ease.out);
  const platOut = at(f, N.keychain - 8, 24, ease.in);
  const showPlatforms = f >= N.platforms + PLATFORMS[0].offset && f < N.keychain + 18;

  // AGPL-3.0-only line under the returned window
  const licStyle: React.CSSProperties = {
    fontFamily: fonts.inter,
    fontSize: 42,
    fontWeight: 560,
    letterSpacing: '-0.015em',
    lineHeight: 1.2,
    color: WORLD.ink,
    whiteSpace: 'nowrap',
  };
  const licW = useTextLayout('AGPL-3.0-only', licStyle);
  const underlineW = licW.ready ? Math.min(340, licW.width) : 260;

  // slow camera drift across the window hold and platform marks, easing back to zero by T.native.to
  const panStart = N.window + 28;
  const pan = 28 * (at(f, panStart, N.keychain - panStart, ease.glide) - at(f, N.keychain, N.to - N.keychain, ease.glide));

  return (
    <Ground color={WORLD.ground}>
      <AbsoluteFill style={{ fontFamily: fonts.inter, color: WORLD.ink, transform: `translate3d(${pan.toFixed(2)}px, 0, 0)` }}>
        {/* act line */}
        <div style={{ position: 'absolute', left: 0, right: 0, top: LINE_TOP }}>
          <Words text="A real desktop app. Open source. Yours." start={local(N.line)} arrive="slide" dur={22} gap={0} style={LINE_STYLE} />
        </div>

        {/* desktop window (arrives out of Compose, then the keychain detour) */}
        {f < arrivalEnd ? (
          <WindowArrival f={f} resizeEnd={N.window} end={arrivalEnd} />
        ) : (
          <MailsyWindow f={f} keyState={keyState} />
        )}

        {/* macOS / Windows / Linux marks with their installers */}
        {showPlatforms && (
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 884,
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              gap: 76,
              transform: `translateY(${mix(platOut, 0, 330) + mix(platIn, 200, 0)}px) scale(${mix(platOut, 1, 0.94) * mix(platIn, 0.94, 1)})`,
              transformOrigin: '960px 916px',
            }}
          >
            {PLATFORMS.map((p) => {
              const start = N.platforms + p.offset;
              if (f < start) return null;
              const pIn = at(f, start, 26, ease.out);
              return (
                <div
                  key={p.mark}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    opacity: clamp(pIn * 2.2),
                    transform: `translateY(${mix(pIn, 64, 0)}px) scale(${mix(pIn, 0.82, 1)})`,
                    transformOrigin: '50% 50%',
                  }}
                >
                  <Brand name={p.mark} size={64} />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontSize: 30, fontWeight: 600, letterSpacing: '-0.012em', lineHeight: 1.15, color: WORLD.ink, whiteSpace: 'nowrap' }}>{p.name}</span>
                    <span style={{ fontSize: 22, fontWeight: 450, letterSpacing: '-0.005em', lineHeight: 1.2, color: WORLD.muted, whiteSpace: 'nowrap' }}>{p.detail}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* keychain caption */}
        {f >= N.keychain + 10 && f < N.license - 15 && (
          <div style={{ position: 'absolute', left: 0, right: 0, top: 824 }}>
            <Words
              text="Encrypted with your OS keychain"
              start={local(N.keychain + 10)}
              arrive="slide"
              dur={16}
              gap={0}
              leaveAt={local(N.license - 15)}
              leave="cut"
              style={{ fontFamily: fonts.inter, fontSize: 42, fontWeight: 520, letterSpacing: '-0.015em', lineHeight: 1.2, color: WORLD.ink, whiteSpace: 'nowrap' }}
            />
          </div>
        )}

        {/* license line */}
        {f >= N.license && (
          <div style={{ position: 'absolute', left: 0, right: 0, top: 888, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Icon name="Scale" size={34} color={WORLD.inkSoft} stroke={1.9} />
              <Words text="AGPL-3.0-only" start={local(N.license)} arrive="slide" dur={18} gap={0} style={licStyle} />
            </div>
            <div
              style={{
                width: underlineW,
                height: 2,
                borderRadius: 1,
                background: WORLD.lineStrong,
                transform: `scaleX(${at(f, N.license + 4, 26, ease.out)})`,
                transformOrigin: '50% 50%',
              }}
            />
          </div>
        )}
      </AbsoluteFill>
    </Ground>
  );
};

export const nativeDuration = T.native.to - T.native.from;

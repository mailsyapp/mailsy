// Act 3 — Keyboard (0:10–0:21) · global frames 600–1260 (660 f at 60 fps).
//
// 600–642  full-ui: inbox carried from States (Open 11 · Waiting 3 · Snoozed 3 · Settled 8);
//          Launch checklist focused; empty reader; line "Every action is a key." arrives (612).
// 642–718  macro on the Open rows: j (642) moves focus to Q3 budget draft, j (664) clamps at the
//          last row with a small nudge, k (686) moves back to Launch checklist. Keycaps ride in.
// 718–762  full-ui: Enter opens Launch checklist — the row expands into the reader card; it
//          becomes read (dot + bold clear); r (762) opens the reply composer with the caret in
//          the Message body; line 1 leaves before the camera pushes in.
// 762–936  camera pushes into the composer: "Thursday works. Locking it in." is typed at a
//          believable cadence on the 786/816/846/876 ticks (last key 899), caret moves, body
//          focused; slow push-in on the typing.
// 936–1002 ⌘↵ presses Send (936): the reply flies up into the thread and lands (948); the undo
//          notice appears (942) "Message will send in N seconds." + Undo and counts 5→0 while
//          the camera shows the thread landing, then the notice and Pending actions.
// 1002–1050 z presses Undo (1002): the notice collapses, the sent message arcs back into the
//          composer body; camera pulls back; # (1050) trashes the thread: row slides out,
//          Open 11→10, reader returns to "No conversation selected".
// 1086–1122 macro: v (1086) restores the row to Open along an arc, Open 10→11, thread reopens;
//          camera pulls back; Shift+U (1122) marks the row unread (bold subject, unread dot).
// 1158–1260 ? opens the Keyboard shortcuts sheet over the app (camera pulls back to the full
//          window): backdrop dims, the four groups land, line "The whole app on one screen."
//          arrives, the Compose row lights for the join into Compose.
//
// Note: T.keyboard.line2 (972) sits inside the undo countdown, so the sheet line is timed from
// T.keyboard.sheetKey + 8 (it is the line that belongs on the shortcut sheet).
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { at, clamp, ease, fonts, Ground, live, logMix, mix, Words } from '../../../kit';
import { T } from '../timeline';
import { WORLD } from '../world';
import {
  APP,
  AppIcon,
  AppWindow,
  FocusRing,
  Keycap,
  ListRow,
  ReaderThreadCard,
  ReplyComposer,
  ShortcutsSheet,
  Sidebar,
  approvalRow,
  budgetRow,
  deployRow,
  launchRow,
  meetupRow,
  standupRow,
  type ListRowData,
  type ReaderMessage,
  type SidebarSection,
} from '../ui';

const K = T.keyboard;

const LINE1 = 'Every action is a key.';
const LINE2 = 'The whole app on one screen.';
const REPLY_TEXT = 'Thursday works. Locking it in.';
// Character offsets from T.keyboard.typeStart (786): ticks land on w (816), L (846), i (876); last key 899.
const TYPE_OFFSETS = [0, 4, 8, 12, 15, 17, 20, 23, 26, 30, 34, 38, 42, 46, 50, 55, 60, 64, 68, 71, 75, 79, 82, 85, 90, 95, 100, 105, 108, 113];

// Layout truth (window logical px at 900×670, matching the 900×670 reference set).
const CARD_X = APP.sidebarW + APP.readerPad; // 299
const CARD_TOP = 24 + APP.readerTop; // 46.9
const CARD_W = APP.readerStageW; // 577
const CARD_MIN_H = APP.readerMinH; // 368.5
const ROW_X = 24;
const ROW_W = 239;
const ROW_H = 43.4;
const ROW0_Y = 92;
const ROW1_Y = 135.4;
const ROW_SURFACE_H = 41.4;
const MSG1_H = 117.8;
const MSG2_BLOCK = 126.8; // 8 margin-top + 1 border + 117.8
const MSG2_Y = 307.7;
const COMPOSER_X = CARD_X + 1 + 27; // 327
const COMPOSER_PAD_TOP = 227.6; // composer top → body editor top
const COMPOSER_SEND = { x: COMPOSER_X + 490, y: 462.6 };
const COMPOSER_UNDO = { x: COMPOSER_X + 486, y: 463.6 };

const composerTopAt = (scroll: number, hasMsg2: boolean) =>
  CARD_TOP - scroll + 1 + 27 + 96 + 10 + MSG1_H + (hasMsg2 ? MSG2_BLOCK : 0) + 20;

// Derived action frames (all from T.keyboard).
const SEND_LAND = K.send + 12; // 948
const UNDO_MSG_LIFT = K.undoKey + 10; // 1012
const UNDO_MSG_REMOVE = K.undoKey + 14; // 1016
const UNDO_FILL_START = K.undoKey + 18; // 1020
const UNDO_FILL_DUR = 6;
const UNDO_BACK_START = K.undoKey + 30; // 1032
const TRASH_OUT_DUR = 16;
const RESTORE_DUR = 18;
const RESTORE_LAND = K.restoreKey + RESTORE_DUR; // 1104
const MORPH_DUR = 22;
const SHEET_LINE = K.sheetKey + 8; // 1166

type Cam = { s: number; x: number; y: number };

const CAM_FULL: Cam = { s: 1.26, x: 393, y: 178 };
const CAM_SIDE: Cam = { s: 2.3, x: 360, y: 270 };
const CAM_COMPOSE: Cam = { s: 2.2, x: -20, y: -374 };
const CAM_COMPOSE_PUSH: Cam = { s: 2.24, x: -20, y: -378 };
const CAM_THREAD: Cam = { s: 2.2, x: -20, y: 93 };
const CAM_COMPOSE2: Cam = { s: 2.2, x: -20, y: -374 };
const CAM_COMPOSE2_PUSH: Cam = { s: 2.24, x: -20, y: -378 };
const CAM_UNDO: Cam = { s: 2.0, x: -20, y: -335.4 };
const CAM_UNDO_PUSH: Cam = { s: 2.04, x: -30, y: -342 };
const CAM_SHEET_NEAR: Cam = { s: 1.9, x: 105, y: 160 };
const CAM_SHEET_FAR: Cam = { s: 1.72, x: 186, y: 160 };

const mixCam = (a: Cam, b: Cam, p: number): Cam => ({
  s: logMix(p, a.s, b.s),
  x: mix(p, a.x, b.x),
  y: mix(p, a.y, b.y),
});

const quad = (p: number, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number) => {
  const u = 1 - p;
  return { x: u * u * x0 + 2 * u * p * cx + p * p * x1, y: u * u * y0 + 2 * u * p * cy + p * p * y1 };
};

/** Content-pane scroll of the reader card (logical px). */
const scrollAt = (f: number): number => {
  if (f < K.reply) return 0;
  if (f < K.reply + 28) return mix(at(f, K.reply, 28, ease.inOut), 0, 230);
  if (f < K.undoStart) return 230;
  if (f < K.send + 18) return mix(at(f, K.undoStart, 12, ease.inOut), 230, 100); // 942–954
  if (f < K.undoStart + 30) return mix(at(f, K.undoStart + 12, 18, ease.inOut), 100, 356.8); // 954–972
  if (f < K.undoKey) return 356.8;
  if (f < UNDO_MSG_REMOVE) return mix(at(f, K.undoKey, 14, ease.inOut), 356.8, 100); // 1002–1016
  if (f < UNDO_MSG_REMOVE + 10) return mix(at(f, UNDO_MSG_REMOVE, 10, ease.out), 100, 0); // 1016–1026
  return 0;
};

/** Base camera framing (no idle). */
const cameraBase = (f: number): Cam => {
  if (f < K.line1 + 4) return CAM_FULL;
  if (f < 640) return mixCam(CAM_FULL, CAM_SIDE, at(f, 616, 24, ease.inOut));
  if (f < 694) return CAM_SIDE;
  if (f < 720) return mixCam(CAM_SIDE, CAM_FULL, at(f, 694, 26, ease.inOut));
  if (f < K.reply + 2) return CAM_FULL;
  if (f < K.reply + 28) return mixCam(CAM_FULL, CAM_COMPOSE, at(f, K.reply + 2, 26, ease.inOut)); // 764–790
  if (f < K.send) return mixCam(CAM_COMPOSE, CAM_COMPOSE_PUSH, at(f, K.reply + 28, K.send - (K.reply + 28), ease.out));
  if (f < K.undoStart) return CAM_COMPOSE_PUSH;
  if (f < K.send + 18) return mixCam(CAM_COMPOSE_PUSH, CAM_THREAD, at(f, K.undoStart, 12, ease.inOut)); // 942–954
  if (f < K.undoStart + 30) return mixCam(CAM_THREAD, CAM_COMPOSE2, at(f, K.undoStart + 12, 18, ease.inOut)); // 954–972
  if (f < K.undoKey) return mixCam(CAM_COMPOSE2, CAM_COMPOSE2_PUSH, at(f, K.undoStart + 30, K.undoKey - (K.undoStart + 30), ease.out));
  if (f < K.undoKey + 16) return mixCam(CAM_COMPOSE2_PUSH, CAM_UNDO, at(f, K.undoKey, 16, ease.inOut)); // 1002–1018
  if (f < UNDO_BACK_START) return mixCam(CAM_UNDO, CAM_UNDO_PUSH, at(f, K.undoKey + 16, UNDO_BACK_START - (K.undoKey + 16), ease.out));
  // (camera pulls back to the full window for the trash key)
  if (f < K.trashKey) return mixCam(CAM_UNDO_PUSH, CAM_FULL, at(f, UNDO_BACK_START, K.trashKey - UNDO_BACK_START, ease.inOut)); // 1032–1050
  if (f < K.trashKey + 10) return CAM_FULL;
  if (f < K.restoreKey - 2) return mixCam(CAM_FULL, CAM_SIDE, at(f, K.trashKey + 10, K.restoreKey - 2 - (K.trashKey + 10), ease.inOut)); // 1060–1084
  if (f < K.restoreKey + 14) return CAM_SIDE;
  if (f < K.unreadKey) return mixCam(CAM_SIDE, CAM_FULL, at(f, K.restoreKey + 14, K.unreadKey - (K.restoreKey + 14), ease.inOut)); // 1100–1122
  if (f < K.sheetKey - 8) return CAM_FULL;
  if (f < K.sheetKey + 8) return mixCam(CAM_FULL, CAM_SHEET_NEAR, at(f, K.sheetKey - 8, 16, ease.inOut)); // 1150–1166
  if (f < K.sheetKey + 82) return mixCam(CAM_SHEET_NEAR, CAM_SHEET_FAR, at(f, K.sheetKey + 8, 74, ease.glide)); // 1166–1240
  return CAM_SHEET_FAR;
};

/** Camera with idle breath/drift and a very slow push so no hold is ever dead still. */
const cameraAt = (f: number, from: number): Cam => {
  const c = cameraBase(f);
  const t = f - from;
  const push = Math.exp(0.0022 * (t / 60));
  const breath = 1 + 0.0035 * Math.sin((2 * Math.PI * t) / 210 + 0.6);
  const dx = 1.6 * Math.sin((2 * Math.PI * t) / 190 + 0.3);
  const dy = 1.2 * Math.sin((2 * Math.PI * t) / 170 + 1.1);
  return { s: c.s * push * breath, x: c.x + dx, y: c.y + dy };
};

const LAUNCH_MSG: ReaderMessage = {
  id: 'launch-1',
  who: 'Ada Lovelace',
  email: 'ada@example.com',
  initials: 'AL',
  time: '2 months ago',
  recipients: 'To: me@example.com',
  expanded: true,
  body: 'Final review of the launch checklist before Friday.',
};

const SENT_MSG: ReaderMessage = {
  id: 'launch-2',
  who: 'You',
  email: 'me@example.com',
  initials: 'ME',
  time: 'this minute',
  recipients: 'To: ada@example.com',
  expanded: true,
  body: REPLY_TEXT,
};

const QUOTE = (
  <>
    On Tue, Oct 13, 2026, 9:00 AM, Ada Lovelace &lt;ada@example.com&gt; wrote:
    <blockquote style={{ margin: '0 0 0 0.8ex', borderLeft: '1px solid #ccc', paddingLeft: '1ex' }}>
      Final review of the launch checklist before Friday.
    </blockquote>
  </>
);

const EmptyReader: React.FC = () => (
  <div
    style={{
      position: 'absolute',
      inset: 0,
      display: 'grid',
      justifyItems: 'center',
      alignContent: 'center',
      color: WORLD.muted,
      textAlign: 'center',
      fontFamily: fonts.inter,
    }}
  >
    <div
      style={{
        padding: 12,
        border: `1px solid ${WORLD.line}`,
        borderRadius: 12,
        background: '#f7f7f5',
        display: 'grid',
        placeItems: 'center',
      }}
    >
      <AppIcon name="inbox" size={22} stroke={1.5} color={WORLD.muted} />
    </div>
    <h2 style={{ margin: '13px 0 4px', fontSize: 14, fontWeight: 600, lineHeight: 1.2, color: WORLD.ink }}>No conversation selected</h2>
    <p style={{ margin: 0, fontSize: 13, color: WORLD.muted }}>Choose a conversation to read it here.</p>
  </div>
);

const KeyFlight: React.FC<{
  label: string;
  f: number;
  start: number;
  land: number;
  exitEnd: number;
  size?: number;
  to: [number, number];
  from?: [number, number];
}> = ({ label, f, start, land, exitEnd, size = 64, to, from }) => {
  if (f < start || f > exitEnd) return null;
  const appear = at(f, start, 7, ease.out);
  const travel = at(f, start + 2, Math.max(1, land - start - 2), ease.inOut);
  const press = at(f, land, 5, ease.out);
  const exit = at(f, land + 4, Math.max(1, exitEnd - land - 4), ease.in);
  const f0: [number, number] = from ?? [to[0] + 190, to[1] + 150];
  const ctrl: [number, number] = [(f0[0] + to[0]) / 2 + 54, (f0[1] + to[1]) / 2 - 66];
  const pos = quad(travel, f0[0], f0[1], ctrl[0], ctrl[1], to[0], to[1]);
  const scale = mix(appear, 0.72, 1) * (1 - 0.16 * exit);
  const opacity = clamp(appear * 2) * (1 - exit);
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        transform: `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%) scale(${scale})`,
        transformOrigin: '50% 50%',
        opacity,
        zIndex: 30,
      }}
    >
      <Keycap label={label} size={size} pressed={press * (1 - exit)} />
    </div>
  );
};

const FlyMessage: React.FC<{
  f: number;
  start: number;
  land: number;
  from: [number, number];
  to: [number, number];
}> = ({ f, start, land, from, to }) => {
  if (f < start || f > land + 2) return null;
  const p = at(f, start, Math.max(1, land - start), ease.inOut);
  const fade = 1 - at(f, land - 1, 3, ease.in);
  const ctrl: [number, number] = [(from[0] + to[0]) / 2 + 90, Math.min(from[1], to[1]) - 60];
  const pos = quad(p, from[0], from[1], ctrl[0], ctrl[1], to[0], to[1]);
  // Starts as the body's text line (no card) and gathers a white chip + shadow as it flies.
  const chip = clamp(p * 2.2);
  const scale = mix(p, 1, 0.88);
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        transform: `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%) scale(${scale})`,
        transformOrigin: '50% 50%',
        opacity: fade,
        zIndex: 28,
      }}
    >
      <div
        style={{
          padding: `${mix(chip, 0, 10)}px ${mix(chip, 0, 18)}px`,
          borderRadius: 10,
          border: `1px solid rgba(228, 230, 224, ${chip})`,
          background: `rgba(255, 255, 255, ${chip})`,
          color: WORLD.ink,
          boxShadow: `0 ${mix(chip, 0, 10)}px ${mix(chip, 0, 26)}px rgba(37, 44, 28, ${0.16 * chip})`,
          fontFamily: fonts.inter,
          fontSize: 34,
          fontWeight: 450,
          lineHeight: 1.2,
          whiteSpace: 'nowrap',
        }}
      >
        {REPLY_TEXT}
      </div>
    </div>
  );
};

export const Keyboard: React.FC<{ from?: number }> = ({ from = K.from }) => {
  const f = useCurrentFrame() + from;
  const { fps } = useVideoConfig();
  const t = f - from;

  const cam = cameraAt(f, from);
  const scrollY = scrollAt(f);
  const targetAt = (land: number, lx: number, ly: number): [number, number] => {
    const c = cameraAt(land, from);
    return [c.x + lx * c.s, c.y + ly * c.s];
  };

  // ---- line 1 (leaves before the camera pushes into the composer) ----
  const line1Idle = live(f, { fps, drift: 1.1, push: 0.003, roll: 0, seed: 11, start: K.line1 });

  // ---- list / focus / selection state ----
  const focusIdx = f < K.j1 ? 0 : f < K.k ? 1 : 0;
  const budgetSelected = f >= K.j1 && f < K.k;
  const launchUnread = f < K.enter || f >= K.unreadKey;
  const launchFlyingOut = f >= K.trashKey && f < K.trashKey + TRASH_OUT_DUR;
  const launchHidden = f >= K.trashKey && f < K.restoreKey + 4;
  const launchSelected = (f < K.trashKey || f >= K.restoreKey) && focusIdx === 0;
  const launchEnter = at(f, K.restoreKey + 4, 12, ease.out);
  const launchEnterOp = at(f, K.restoreKey + 4, 6, ease.out);

  const trashOut = at(f, K.trashKey, TRASH_OUT_DUR, ease.in);
  const budgetUp =
    f < K.trashKey
      ? 0
      : f < K.restoreKey
        ? at(f, K.trashKey + 2, 20, ease.out)
        : 1 - at(f, K.restoreKey, 8, ease.out);

  const openCount = f < K.trashKey ? 11 : f < K.restoreKey ? 10 : 11;
  const openRoll =
    f < K.trashKey
      ? undefined
      : f < K.restoreKey
        ? { from: 11, p: at(f, K.trashKey + 2, 22, ease.out) }
        : { from: 10, p: at(f, K.restoreKey + 4, 22, ease.out) };

  const j2Nudge = at(f, K.j2, 4, ease.out) * (1 - at(f, K.j2 + 4, 10, ease.out));
  const unreadLift = at(f, K.unreadKey, 4, ease.out) * (1 - at(f, K.unreadKey + 4, 12, ease.out));
  const j1Pulse = at(f, K.j1, 4, ease.out) * (1 - at(f, K.j1 + 4, 10, ease.out));
  const kPulse = at(f, K.k, 4, ease.out) * (1 - at(f, K.k + 4, 10, ease.out));

  const launchEntering = f >= K.restoreKey + 4 && f < RESTORE_LAND;
  const launchRowData: ListRowData = launchRow({
    unread: launchUnread,
    selected: launchSelected,
    hidden: launchHidden,
    style: {
      transform: launchEntering
        ? `translateY(${mix(launchEnter, -12, 0)}px) scale(${mix(launchEnter, 0.96, 1) * (1 + 0.035 * unreadLift)})`
        : `scale(${1 + 0.035 * unreadLift + 0.025 * (focusIdx === 0 ? kPulse : 0)})`,
      transformOrigin: '50% 50%',
      opacity: launchEntering ? launchEnterOp : 1,
    },
  });
  const budgetRowData: ListRowData = budgetRow({
    selected: budgetSelected,
    style: {
      transform: `translateY(${-ROW_H * budgetUp + 3 * j2Nudge}px) scale(${1 + 0.02 * j1Pulse})`,
      transformOrigin: '50% 50%',
    },
  });

  const sections: SidebarSection[] = [
    {
      id: 'open',
      name: 'Open',
      count: openCount,
      icon: 'circle',
      rows: [launchRowData, budgetRowData],
      countRoll: openRoll,
    },
    { id: 'waiting', name: 'Waiting', count: 3, icon: 'send', rows: [approvalRow()] },
    {
      id: 'snoozed',
      name: 'Snoozed',
      count: 3,
      icon: 'alarmClock',
      rows: [deployRow({ date: 'Fri 8:00 AM', selected: false }), meetupRow()],
    },
    { id: 'settled', name: 'Settled', count: 8, icon: 'check', rows: [standupRow()] },
  ];

  // Focus ring on the row (window logical px)
  let ringY = ROW0_Y;
  if (f >= K.j1 && f < K.k) ringY = mix(at(f, K.j1, 12, ease.inOut), ROW0_Y, ROW1_Y);
  else if (f >= K.k && f < K.restoreKey) ringY = mix(at(f, K.k, 12, ease.inOut), ROW1_Y, ROW0_Y);
  ringY += 5 * j2Nudge;
  const ringFade =
    f < K.enter
      ? 1
      : f < K.enter + 8
        ? 1 - at(f, K.enter, 8, ease.out)
        : f < RESTORE_LAND
          ? 0
          : at(f, RESTORE_LAND, 8, ease.out);
  const ringOpacity = ringFade * (0.82 + 0.18 * Math.sin((2 * Math.PI * t) / 86));

  const sidebarChildren = (
    <>
      {ringOpacity > 0.01 && (
        <div
          style={{
            position: 'absolute',
            left: ROW_X,
            top: 0,
            width: ROW_W,
            height: ROW_SURFACE_H,
            transform: `translateY(${ringY + 1}px)`,
            opacity: ringOpacity,
          }}
        >
          <FocusRing radius={6} inset={0} color={WORLD.accent} glow={WORLD.accentSoft} />
        </div>
      )}
      {launchFlyingOut && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: ROW_W,
            transform: `translate3d(${ROW_X - 280 * trashOut}px, ${ROW0_Y + 22 * trashOut * trashOut}px, 0) rotate(${-3 * trashOut}deg) scale(${1 + 0.04 * trashOut})`,
            transformOrigin: '50% 50%',
            zIndex: 12,
          }}
        >
          <ListRow row={launchRow({ unread: false, selected: true })} surfaceStyle={{ boxShadow: `0 ${12 * trashOut}px ${30 * trashOut}px rgba(0,0,0,${0.35 * trashOut})` }} />
        </div>
      )}
    </>
  );

  // ---- reader / thread / composer state ----
  const readerFromMorph = f >= K.enter + MORPH_DUR;
  const readerReopenAt = K.restoreKey + 10;
  const readerGone = f >= K.trashKey + 14 && f < readerReopenAt;
  const readerShow = (readerFromMorph && !readerGone) || f >= readerReopenAt;
  let readerOpacity = 1;
  let readerTy = 0;
  let readerScale = 1;
  if (f >= K.trashKey && f < K.trashKey + 14) {
    const q = at(f, K.trashKey, 12, ease.in);
    readerOpacity = 1 - q;
    readerTy = -18 * q;
    readerScale = 1 - 0.012 * q;
  } else if (f >= readerReopenAt) {
    const p = at(f, readerReopenAt, 16, ease.out);
    readerOpacity = at(f, readerReopenAt, 12, ease.out);
    readerTy = mix(p, 18, 0);
    readerScale = mix(p, 0.985, 1);
  }

  const emptyOpacity =
    f < K.enter
      ? 1
      : f < K.enter + 10
        ? 1 - at(f, K.enter, 10, ease.in)
        : f < K.trashKey
          ? 0
          : f < K.trashKey + 12
            ? at(f, K.trashKey + 2, 10, ease.out)
            : f < readerReopenAt
              ? 1
              : f < readerReopenAt + 3
                ? 1 - at(f, readerReopenAt, 3, ease.out)
                : 0;

  const morphP = at(f, K.enter, MORPH_DUR, ease.out);
  const showMorph = f >= K.enter && f < K.enter + MORPH_DUR;

  const msg2Present = f >= SEND_LAND && f < UNDO_MSG_REMOVE;
  const messages: ReaderMessage[] = msg2Present ? [LAUNCH_MSG, SENT_MSG] : [LAUNCH_MSG];

  // typing / body
  const typeStart = K.typeStart;
  const typedCount = TYPE_OFFSETS.filter((o) => f >= typeStart + o).length;
  const restoredCount = Math.ceil(clamp((f - UNDO_FILL_START) / UNDO_FILL_DUR) * REPLY_TEXT.length);
  const body =
    f < K.send ? REPLY_TEXT.slice(0, typedCount) : f < UNDO_FILL_START ? '' : REPLY_TEXT.slice(0, restoredCount);
  const bodyFocused = f >= K.reply && (f < K.send || f >= K.undoKey + 2);
  const typingSolid = (f >= typeStart && f <= typeStart + TYPE_OFFSETS[TYPE_OFFSETS.length - 1] + 4) || (f >= K.undoKey + 2 && f <= UNDO_FILL_START + UNDO_FILL_DUR + 4);
  const caretOn = typingSolid || Math.floor(f / 16) % 2 === 0;

  // undo notice countdown 5→0 (steps), collapse after z
  const undoVisible = f >= K.undoStart && f < K.undoKey + 10;
  const undoSeconds = !undoVisible
    ? null
    : f < K.undoStart + 12
      ? 5
      : f < K.undoStart + 24
        ? 4
        : f < K.undoStart + 33
          ? 3
          : f < K.undoStart + 42
            ? 2
            : f < K.undoStart + 51
              ? 1
              : 0;
  const undoCollapse = at(f, K.undoKey, 10, ease.in);
  const busy = f >= K.send && f < K.undoKey + 2;
  const sendPressed = at(f, K.send, 3, ease.out) * (1 - at(f, K.send + 3, 8, ease.out));
  const undoPressed = at(f, K.undoKey, 3, ease.out) * (1 - at(f, K.undoKey + 3, 8, ease.out));

  const composerOpen = f >= K.reply && f < K.trashKey + 14;
  const composerNode = composerOpen ? (
    <ReplyComposer
      to="Ada Lovelace <ada@example.com>"
      subject="Re: Launch checklist"
      body={body}
      quote={QUOTE}
      placeholder={f >= K.send && f < SEND_LAND ? '\u00a0' : 'Type your message...'}
      bodyFocused={bodyFocused}
      caretOn={caretOn}
      sendLabel={busy ? 'Pending' : 'Send'}
      sendDisabled={busy}
      sendPressed={sendPressed}
      undoSeconds={undoSeconds}
      undoPressed={undoPressed}
      undoCollapse={undoCollapse}
      style={{
        opacity: clamp(at(f, K.reply - 2, 6, ease.out) * 1.8),
        transform: `translateY(${mix(at(f, K.reply - 2, 14, ease.out), 16, 0)}px)`,
      }}
    />
  ) : null;

  // ---- keycap targets (screen px at the cue frame) ----
  const rowTarget = (land: number, idx: number): [number, number] =>
    targetAt(land, ROW_X + ROW_W - 30, ROW0_Y + idx * ROW_H + 1 + ROW_SURFACE_H / 2);
  const composeHasMsg2At = (frame: number) => frame >= SEND_LAND && frame < UNDO_MSG_REMOVE;
  const sendBtnTarget = (): [number, number] => {
    const c = cameraAt(K.send, from);
    const top = composerTopAt(scrollAt(K.send), false);
    return [c.x + COMPOSER_SEND.x * c.s, c.y + (top + COMPOSER_SEND.y) * c.s];
  };
  const undoBtnTarget = (): [number, number] => {
    const c = cameraAt(K.undoKey, from);
    const top = composerTopAt(scrollAt(K.undoKey), composeHasMsg2At(K.undoKey));
    return [c.x + COMPOSER_UNDO.x * c.s, c.y + (top + COMPOSER_UNDO.y) * c.s];
  };
  const replyBodyTarget = (): [number, number] => {
    const c = cameraAt(K.reply, from);
    const top = composerTopAt(scrollAt(K.reply), false);
    return [c.x + (COMPOSER_X + 77 + 110) * c.s, c.y + (top + COMPOSER_PAD_TOP + 26) * c.s];
  };

  // message flight endpoints
  // Approximate text-run centers so the sent reply lifts from the body's text line and lands as the thread's line.
  const BODY_TEXT_W = 200; // logical px at 16 px Inter for REPLY_TEXT
  const MSG_TEXT_W = 175; // logical px at 14 px Inter
  const sendFrom: [number, number] = (() => {
    const c = cameraAt(K.send, from);
    const top = composerTopAt(scrollAt(K.send), false);
    return [c.x + (COMPOSER_X + 77 + 10 + BODY_TEXT_W / 2) * c.s, c.y + (top + COMPOSER_PAD_TOP + 8 + 2 + 10.8) * c.s];
  })();
  const sendTo: [number, number] = (() => {
    const c = cameraAt(SEND_LAND, from);
    const top = MSG2_Y - scrollAt(SEND_LAND);
    return [c.x + (CARD_X + 28 + 4 + MSG_TEXT_W / 2) * c.s, c.y + (top + 1 + 45 + 2 + 14.4 + 18 + 11.2) * c.s];
  })();
  const undoFrom: [number, number] = (() => {
    const c = cameraAt(UNDO_MSG_LIFT, from);
    const top = MSG2_Y - scrollAt(UNDO_MSG_LIFT);
    return [c.x + (CARD_X + 28 + 4 + MSG_TEXT_W / 2) * c.s, c.y + (top + 1 + 45 + 2 + 14.4 + 18 + 11.2) * c.s];
  })();
  const undoTo: [number, number] = (() => {
    const c = cameraAt(UNDO_FILL_START + 4, from);
    const top = composerTopAt(scrollAt(UNDO_FILL_START + 4), false);
    return [c.x + (COMPOSER_X + 77 + 10 + BODY_TEXT_W / 2) * c.s, c.y + (top + COMPOSER_PAD_TOP + 8 + 2 + 10.8) * c.s];
  })();

  // ---- sheet beat ----
  const sheetOn = f >= K.sheetKey;
  const sheetIn = at(f, K.sheetKey, 22, ease.out);
  const sheetPull = at(f, K.sheetKey + 8, 74, ease.glide);
  const sheetIdle = live(f, { fps, drift: 2.2, push: 0, roll: 0, seed: 4 });
  const sheetScale = mix(sheetIn, 0.72, 1) * mix(sheetPull, 1.05, 1) * (1 + 0.004 * Math.sin((2 * Math.PI * t) / 170)) * sheetIdle.scale;
  const sheetGroupReveal = [
    at(f, K.sheetKey + 3, 12, ease.out),
    at(f, K.sheetKey + 6, 12, ease.out),
    at(f, K.sheetKey + 9, 12, ease.out),
    at(f, K.sheetKey + 12, 12, ease.out),
  ];
  const highlightCompose = at(f, K.to - 34, 18, ease.inOut);
  const line2Idle = live(f, { fps, drift: 1.1, push: 0.003, roll: 0, seed: 13, start: K.sheetKey });
  const dimP = at(f, K.sheetKey, 12, ease.out);

  const readerLayer = readerShow ? (
    <div
      style={{
        position: 'absolute',
        left: APP.readerPad,
        top: CARD_TOP - scrollY,
        width: CARD_W,
        opacity: readerOpacity,
        transform: `translateY(${readerTy}px) scale(${readerScale})`,
        transformOrigin: '50% 28%',
      }}
    >
      <ReaderThreadCard
        title="Launch checklist"
        messages={messages}
        width={CARD_W}
        minHeight={CARD_MIN_H}
        footer={composerNode}
      />
    </div>
  ) : null;

  const morphBox = {
    x: mix(morphP, ROW_X, CARD_X),
    y: mix(morphP, ROW0_Y + 1, CARD_TOP),
    w: mix(morphP, ROW_W, CARD_W),
    h: mix(morphP, ROW_SURFACE_H, CARD_MIN_H),
    r: mix(morphP, 6, 22),
  };

  const overlay = (
    <>
      {/* reader content clip (window content pane) */}
      <div
        style={{
          position: 'absolute',
          left: APP.sidebarW,
          top: 0,
          width: APP.contentW,
          height: APP.h,
          overflow: 'hidden',
          zIndex: 4,
        }}
      >
        {readerLayer}
      </div>

      {/* Enter: the focused row expands into the reader card */}
      {showMorph && (
        <div
          style={{
            position: 'absolute',
            left: morphBox.x,
            top: morphBox.y,
            width: morphBox.w,
            height: morphBox.h,
            borderRadius: morphBox.r,
            overflow: 'hidden',
            background: '#fff',
            border: `1px solid ${WORLD.line}`,
            boxShadow: `0 ${2 * morphP}px ${4 * morphP}px rgba(37,44,28,${0.03 * morphP}), 0 ${16 * morphP}px ${44 * morphP}px rgba(37,44,28,${0.047 * morphP})`,
            zIndex: 10,
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              padding: '4px 9px 4px 13px',
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1fr) auto',
              alignItems: 'center',
              gap: 7,
              opacity: 1 - clamp(morphP * 2),
              fontFamily: fonts.inter,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
              <span style={{ fontSize: 13, lineHeight: 1.35, fontWeight: 600, color: WORLD.side.ink }}>Launch checklist</span>
              <span style={{ fontSize: 11, lineHeight: 1.35, fontWeight: 600, color: WORLD.side.inkSoft }}>Ada Lovelace</span>
            </div>
            <span style={{ fontSize: 11, color: WORLD.side.muted, fontVariantNumeric: 'tabular-nums' }}>Mon</span>
          </div>
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: CARD_W,
              height: CARD_MIN_H,
              opacity: clamp((morphP - 0.18) * 1.6),
            }}
          >
            <ReaderThreadCard
              title="Launch checklist"
              messages={[LAUNCH_MSG]}
              width={CARD_W}
              minHeight={CARD_MIN_H}
              style={{ border: 'none', borderRadius: 0, boxShadow: 'none' }}
            />
          </div>
        </div>
      )}

      {/* shortcut sheet backdrop */}
      {dimP > 0 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: '#20251f',
            opacity: 0.25 * dimP,
            zIndex: 20,
          }}
        />
      )}
    </>
  );

  return (
    <Ground color={WORLD.ground}>
      <AbsoluteFill style={{ fontFamily: fonts.inter, color: WORLD.ink }}>
        {/* line 1 */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 88,
            display: 'flex',
            justifyContent: 'center',
            transform: `translate3d(${line1Idle.x}px, ${line1Idle.y}px, 0) scale(${line1Idle.scale})`,
            transformOrigin: '50% 50%',
            zIndex: 2,
          }}
        >
          <Words
            text={LINE1}
            start={K.line1 - from}
            arrive="slide"
            gap={3}
            dur={14}
            leaveAt={K.reply - 14 - from}
            leave="rise"
            leaveDur={8}
            style={{ fontSize: 60, fontWeight: 520, letterSpacing: '-0.018em', lineHeight: 1.15, color: WORLD.ink }}
          />
        </div>

        <AppWindow
          scale={cam.s}
          style={{ position: 'absolute', left: cam.x, top: cam.y }}
          overlay={overlay}
          overlayZ={5}
          sidebar={<Sidebar sections={sections} scrollY={0} children={sidebarChildren} />}
        >
          {emptyOpacity > 0.001 && (
            <div style={{ position: 'absolute', inset: 0, opacity: emptyOpacity, transform: `translateY(${mix(emptyOpacity, 8, 0)}px)` }}>
              <EmptyReader />
            </div>
          )}
        </AppWindow>

        {/* sheet line and the shortcut sheet over the app */}
        {sheetOn && (
          <>
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: 86,
                display: 'flex',
                justifyContent: 'center',
                transform: `translate3d(${line2Idle.x}px, ${line2Idle.y}px, 0) scale(${line2Idle.scale})`,
                transformOrigin: '50% 50%',
                zIndex: 6,
              }}
            >
              <Words
                text={LINE2}
                start={SHEET_LINE - from}
                arrive="slide"
                gap={3}
                dur={14}
                style={{ fontSize: 60, fontWeight: 520, letterSpacing: '-0.018em', lineHeight: 1.15, color: WORLD.ink }}
              />
            </div>
            <div
              style={{
                position: 'absolute',
                left: 960,
                top: 590,
                transform: `translate(-50%, -50%) translate(${sheetIdle.x}px, ${sheetIdle.y + mix(sheetIn, 26, 0)}px) scale(${sheetScale})`,
                transformOrigin: '50% 50%',
                opacity: clamp(at(f, K.sheetKey, 6, ease.out) * 1.4),
                zIndex: 25,
              }}
            >
              <ShortcutsSheet
                width={1460}
                scale={2.55}
                keyColumn={190}
                groupReveal={sheetGroupReveal}
                highlightCompose={highlightCompose}
              />
            </div>
          </>
        )}

        {/* keycaps travel to the control they cause */}
        <KeyFlight label="j" f={f} start={K.j1 - 18} land={K.j1} exitEnd={K.j1 + 16} size={64} to={rowTarget(K.j1, 0)} />
        <KeyFlight label="j" f={f} start={K.j2 - 18} land={K.j2} exitEnd={K.j2 + 16} size={64} to={rowTarget(K.j2, 1)} />
        <KeyFlight label="k" f={f} start={K.k - 18} land={K.k} exitEnd={K.k + 16} size={64} to={rowTarget(K.k, 1)} />
        <KeyFlight label="Enter" f={f} start={K.enter - 18} land={K.enter} exitEnd={K.enter + 18} size={56} to={rowTarget(K.enter, 0)} />
        <KeyFlight label="r" f={f} start={K.reply - 18} land={K.reply} exitEnd={K.reply + 18} size={64} to={replyBodyTarget()} />
        <KeyFlight label="⌘↵" f={f} start={K.send - 18} land={K.send} exitEnd={K.send + 9} size={54} to={sendBtnTarget()} from={[sendBtnTarget()[0] + 60, sendBtnTarget()[1] + 140]} />
        <KeyFlight label="z" f={f} start={K.undoKey - 18} land={K.undoKey} exitEnd={K.undoKey + 18} size={64} to={undoBtnTarget()} from={[undoBtnTarget()[0] + 60, undoBtnTarget()[1] + 140]} />
        <KeyFlight label="#" f={f} start={K.trashKey - 18} land={K.trashKey} exitEnd={K.trashKey + 18} size={64} to={rowTarget(K.trashKey, 0)} />
        <KeyFlight label="v" f={f} start={K.restoreKey - 18} land={K.restoreKey} exitEnd={K.restoreKey + 18} size={64} to={rowTarget(K.restoreKey, 0)} />
        <KeyFlight label="Shift+U" f={f} start={K.unreadKey - 18} land={K.unreadKey} exitEnd={K.unreadKey + 18} size={54} to={rowTarget(K.unreadKey, 0)} />
        <KeyFlight label="?" f={f} start={K.sheetKey - 18} land={K.sheetKey} exitEnd={K.sheetKey + 8} size={64} to={[960, 560]} />

        {/* sent reply flight and undo return */}
        <FlyMessage f={f} start={K.send} land={SEND_LAND} from={sendFrom} to={sendTo} />
        <FlyMessage f={f} start={UNDO_MSG_LIFT} land={UNDO_FILL_START + 4} from={undoFrom} to={undoTo} />
      </AbsoluteFill>
    </Ground>
  );
};

export const keyboardDuration = K.to - K.from;

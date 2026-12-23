// Act 2 — States (0:04–0:10) · global frames 240–600.
//
// 240–282  macro on "Deploy window" selected in Open (12 / 3 / 2 / 8); line arrives (f252);
//          e keycap travels to the row and lands (f282).
// 282–354  e settles it: row arcs Open → Settled (f294–354), Open 12→11 and Settled 8→9 roll,
//          camera pulls back to full-ui, row lands selected in Settled.
// 354–414  s keycap lands on the selected row (f366); numbered snooze picker unfolds (f372) in a
//          split framing; 2 keycap lands on option 2 (f414) with its highlight.
// 414–462  picker closes; row arcs Settled → Snoozed with "Fri 8:00 AM" (the Wednesday picker's
//          option 2); Settled 9→8 and Snoozed 2→3 roll; row lands in Snoozed (f462).
// 462–600  macro on the Snoozed row, line held, slow push and row breath.
// Line: "Open. Waiting. Snoozed. Settled." (T.states.line).
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { at, clamp, ease, fonts, Ground, live, logMix, mix, Words } from '../../../kit';
import { T } from '../timeline';
import { WORLD } from '../world';
import {
  APP,
  AppWindow,
  Keycap,
  ListRow,
  ReaderStage,
  ReaderThreadCard,
  Sidebar,
  SnoozePicker,
  approvalRow,
  budgetRow,
  deployRow,
  initialSections,
  launchRow,
  meetupRow,
  sidebarLayout,
  standupRow,
  DEPLOY_THREAD,
  type ListRowData,
  type SidebarSection,
} from '../ui';

const LINE = 'Open. Waiting. Snoozed. Settled.';
const LINE_TOP = 88;

type Cam = { s: number; x: number; y: number; scroll: number };

// Camera framings: the window top always stays below the statement on the ground.
const CAM_MACRO0: Cam = { s: 2.35, x: 222.6, y: 170, scroll: 0 };
const CAM_FULL: Cam = { s: 1.26, x: 393, y: 178, scroll: 0 };
const CAM_SPLIT: Cam = { s: 2.0, x: 110, y: 170, scroll: 150 };
const CAM_MACRO1: Cam = { s: 2.45, x: 240, y: 170, scroll: 342 };

const mixCam = (a: Cam, b: Cam, p: number): Cam => ({
  s: logMix(p, a.s, b.s),
  x: mix(p, a.x, b.x),
  y: mix(p, a.y, b.y),
  scroll: mix(p, a.scroll, b.scroll),
});

const quad = (p: number, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number) => {
  const u = 1 - p;
  return { x: u * u * x0 + 2 * u * p * cx + p * p * x1, y: u * u * y0 + 2 * u * p * cy + p * p * y1 };
};

// Layout slots (logical sidebar px) for the three states of the list.
const afterSettle = (): SidebarSection[] => [
  { id: 'open', name: 'Open', count: 11, icon: 'circle', rows: [launchRow(), budgetRow()] },
  { id: 'waiting', name: 'Waiting', count: 3, icon: 'send', rows: [approvalRow()] },
  { id: 'snoozed', name: 'Snoozed', count: 2, icon: 'alarmClock', rows: [meetupRow()] },
  { id: 'settled', name: 'Settled', count: 9, icon: 'check', rows: [deployRow(), standupRow()] },
];
const afterSnooze = (): SidebarSection[] => [
  { id: 'open', name: 'Open', count: 11, icon: 'circle', rows: [launchRow(), budgetRow()] },
  { id: 'waiting', name: 'Waiting', count: 3, icon: 'send', rows: [approvalRow()] },
  { id: 'snoozed', name: 'Snoozed', count: 3, icon: 'alarmClock', rows: [deployRow({ date: 'Fri 8:00 AM' }), meetupRow()] },
  { id: 'settled', name: 'Settled', count: 8, icon: 'check', rows: [standupRow()] },
];
const L0 = sidebarLayout(initialSections());
const L1 = sidebarLayout(afterSettle());
const L2 = sidebarLayout(afterSnooze());

const SETTLE_FLY_START = T.states.settleMove; // 294
const SETTLE_FLY_DUR = T.states.settleLand - T.states.settleMove - 6; // 54: arrives, then settles to land
const OPEN_SHIFT_START = T.states.settleMove + 2;
const OPEN_SHIFT_DUR = 34;
const SETTLE_SHIFT_START = T.states.settleLand - 34;
const SETTLE_SHIFT_DUR = 34;
const SNOOZE_FLY_START = T.states.snoozePick + 8; // 422
const SNOOZE_FLY_DUR = T.states.snoozeLand - SNOOZE_FLY_START; // 40
const SNOOZE_SHIFT_START = T.states.snoozeLand - 34;
const SNOOZE_SHIFT_DUR = 34;
const PICKER_OPEN_DUR = 20;
const PICKER_FADE_DUR = 8;
const PICKER_CLOSE_DUR = 14;
const HIGHLIGHT_START = T.states.snoozePick - 18;
const HIGHLIGHT_DUR = 18;
const PRESS_DUR = 5;
const OPEN_ROLL_START = T.states.settleMove + 10;
const SETTLED_ROLL_IN_START = T.states.settleLand - 36;
const SNOOZE_ROLL_START = T.states.snoozeLand - 26;
const COUNT_ROLL_DUR = 26;
const DATE_ROLL_START = T.states.snoozeLand - 20;
const DATE_ROLL_DUR = 16;
const CAM_PULL_START = T.states.settleMove - 2;
const CAM_PULL_DUR = 48;
const CAM_SPLIT_DUR = 26;
const CAM_BACK_DUR = 34;
const CAM_MACRO1_START = T.states.snoozeLand + 2;
const CAM_MACRO1_DUR = 36;
const FINAL_PUSH_START = CAM_MACRO1_START;
const FINAL_PUSH_DUR = T.states.to - FINAL_PUSH_START;

const RollingDate: React.FC<{ p: number; from: string; to: string }> = ({ p, from, to }) => {
  const q = Math.max(0, Math.min(1, p));
  return (
    <span
      style={{
        display: 'inline-block',
        position: 'relative',
        height: '1em',
        lineHeight: 1,
        overflow: 'hidden',
        verticalAlign: 'bottom',
        minWidth: '11ch',
        textAlign: 'right',
      }}
    >
      <span style={{ position: 'absolute', right: 0, top: 0, transform: `translateY(${-q * 100}%)` }}>{from}</span>
      <span style={{ position: 'absolute', right: 0, top: 0, transform: `translateY(${(1 - q) * 100}%)` }}>{to}</span>
    </span>
  );
};

const FlyKey: React.FC<{
  label: string;
  f: number;
  start: number;
  land: number;
  exitEnd: number;
  from: [number, number];
  ctrl: [number, number];
  to: [number, number];
  size?: number;
}> = ({ label, f, start, land, exitEnd, from, ctrl, to, size = 68 }) => {
  if (f < start || f > exitEnd) return null;
  const appear = at(f, start, 7, ease.out);
  const travel = at(f, start + 3, Math.max(1, land - start - 3), ease.inOut);
  const press = at(f, land, 5, ease.out);
  const exit = at(f, land + 4, Math.max(1, exitEnd - land - 4), ease.in);
  const pos = quad(travel, from[0], from[1], ctrl[0], ctrl[1], to[0], to[1]);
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

export const States: React.FC<{ from?: number }> = ({ from = T.states.from }) => {
  const f = useCurrentFrame() + from;
  const { fps } = useVideoConfig();

  // ---- camera: macro Open row → full → split picker → full → macro Snoozed row ----
  let cam: Cam = CAM_MACRO0;
  if (f >= CAM_PULL_START && f < T.states.pickerOpen) cam = mixCam(CAM_MACRO0, CAM_FULL, at(f, CAM_PULL_START, CAM_PULL_DUR, ease.inOut));
  else if (f >= T.states.pickerOpen && f < T.states.snoozePick) cam = mixCam(CAM_FULL, CAM_SPLIT, at(f, T.states.pickerOpen, CAM_SPLIT_DUR, ease.inOut));
  else if (f >= T.states.snoozePick && f < CAM_MACRO1_START) cam = mixCam(CAM_SPLIT, CAM_FULL, at(f, T.states.snoozePick, CAM_BACK_DUR, ease.inOut));
  else if (f >= CAM_MACRO1_START) cam = mixCam(CAM_FULL, CAM_MACRO1, at(f, CAM_MACRO1_START, CAM_MACRO1_DUR, ease.inOut));
  const t = f - T.states.from;
  const holdPush = f < CAM_PULL_START ? 0.018 * clamp((f - T.states.from) / (CAM_PULL_START - T.states.from)) : 0.018;
  cam = {
    s: cam.s * Math.exp(holdPush + 0.0022 * Math.sin((2 * Math.PI * t) / 150)),
    x: cam.x + 1.1 * Math.sin((2 * Math.PI * t) / 190),
    y: cam.y + 0.8 * Math.sin((2 * Math.PI * t) / 170 + 1),
    scroll: cam.scroll,
  };
  if (f > FINAL_PUSH_START) {
    const q = clamp((f - FINAL_PUSH_START) / FINAL_PUSH_DUR);
    cam = { ...cam, s: cam.s * Math.exp(0.06 * q), x: cam.x - 10 * q, y: cam.y + 2 * q };
  }

  // ---- line ----
  const lineIdle = live(f, { fps, drift: 1.1, push: 0.003, roll: 0, seed: 11, start: T.states.line });

  // ---- list choreography ----
  const settleP = at(f, SETTLE_FLY_START, SETTLE_FLY_DUR, ease.inOut);
  const openShift = at(f, OPEN_SHIFT_START, OPEN_SHIFT_DUR, ease.out);
  const settleShift = at(f, SETTLE_SHIFT_START, SETTLE_SHIFT_DUR, ease.out);
  const snoozeShift = at(f, SNOOZE_SHIFT_START, SNOOZE_SHIFT_DUR, ease.out);
  const snoozeP = at(f, SNOOZE_FLY_START, SNOOZE_FLY_DUR, ease.inOut);

  const waitingY = f < SNOOZE_FLY_START ? mix(settleShift, L0.sectionY.waiting, L1.sectionY.waiting) : L1.sectionY.waiting;
  const snoozedY = f < SNOOZE_FLY_START ? mix(settleShift, L0.sectionY.snoozed, L1.sectionY.snoozed) : L1.sectionY.snoozed;
  const settledY =
    f < SNOOZE_FLY_START
      ? mix(settleShift, L0.sectionY.settled, L1.sectionY.settled)
      : mix(snoozeShift, L1.sectionY.settled, L2.sectionY.settled);

  const openRollP = at(f, OPEN_ROLL_START, COUNT_ROLL_DUR, ease.out);
  const settledInP = at(f, SETTLED_ROLL_IN_START, COUNT_ROLL_DUR, ease.out);
  const settledOutP = at(f, SNOOZE_ROLL_START, COUNT_ROLL_DUR, ease.out);
  const snoozedRollP = at(f, SNOOZE_ROLL_START, COUNT_ROLL_DUR, ease.out);

  const focusBreath = 0.82 + 0.18 * Math.sin((2 * Math.PI * t) / 86);
  const openLift = at(f, T.states.settleKey, 4, ease.out) * (1 - at(f, T.states.settleKey + 5, 10, ease.out));
  const openScale = 1 + 0.03 * openLift + 0.004 * Math.sin((2 * Math.PI * t) / 80);
  const settledLift = at(f, T.states.snoozeKey, 4, ease.out) * (1 - at(f, T.states.snoozeKey + 5, 10, ease.out));
  const settledScale = 1 + 0.035 * (1 - at(f, T.states.settleLand, 10, ease.out)) + 0.035 * settledLift + 0.004 * Math.sin((2 * Math.PI * t) / 84);
  const snoozedLandP = at(f, T.states.snoozeLand, 10, ease.out);
  const snoozedScale = 1 + 0.045 * (1 - snoozedLandP) + 0.005 * Math.sin((2 * Math.PI * (f - T.states.snoozeLand)) / 74);

  const openRows: ListRowData[] =
    f < SETTLE_FLY_START
      ? [
          deployRow({
            selected: true,
            focused: true,
            focusOpacity: focusBreath,
            style: { transform: `scale(${openScale})`, transformOrigin: '50% 50%' },
          }),
          launchRow(),
          budgetRow(),
        ]
      : [
          launchRow({ style: { transform: `translateY(${APP.rowPitch * (1 - openShift)}px)` } }),
          budgetRow({ style: { transform: `translateY(${APP.rowPitch * (1 - openShift)}px)` } }),
        ];

  const snoozedRows: ListRowData[] =
    f < SNOOZE_FLY_START
      ? [meetupRow()]
      : [
          deployRow({
            date: 'Fri 8:00 AM',
            selected: true,
            focused: true,
            focusOpacity: focusBreath,
            hidden: f < T.states.snoozeLand,
            style: { transform: `scale(${snoozedScale})`, transformOrigin: '50% 50%' },
          }),
          meetupRow({ style: { transform: `translateY(${-APP.rowPitch * (1 - snoozeShift)}px)` } }),
        ];

  const settledRows: ListRowData[] =
    f < SETTLE_FLY_START
      ? [standupRow()]
      : f < SNOOZE_FLY_START
        ? [
            deployRow({
              selected: true,
              focused: true,
              focusOpacity: focusBreath,
              hidden: f < T.states.settleLand,
              style: { transform: `scale(${settledScale})`, transformOrigin: '50% 50%' },
            }),
            standupRow({ style: { transform: `translateY(${-APP.rowPitch * (1 - settleShift)}px)` } }),
          ]
        : [standupRow({ style: { transform: `translateY(${APP.rowPitch * (1 - snoozeShift)}px)` } })];

  const settledCount = f < SNOOZE_ROLL_START ? 9 : 8;
  const settledRoll = f < SNOOZE_ROLL_START ? { from: 8, p: settledInP } : { from: 9, p: settledOutP };

  const sections: SidebarSection[] = [
    { id: 'open', name: 'Open', count: 11, icon: 'circle', rows: openRows, y: L0.sectionY.open, countRoll: { from: 12, p: openRollP } },
    { id: 'waiting', name: 'Waiting', count: 3, icon: 'send', rows: [approvalRow()], y: waitingY },
    {
      id: 'snoozed',
      name: 'Snoozed',
      count: 3,
      icon: 'alarmClock',
      rows: snoozedRows,
      y: snoozedY,
      countRoll: { from: 2, p: snoozedRollP },
    },
    {
      id: 'settled',
      name: 'Settled',
      count: settledCount,
      icon: 'check',
      rows: settledRows,
      y: settledY,
      countRoll: settledRoll,
    },
  ];

  // ---- flying rows (window logical coords, above the sidebar so the lifted row can cross the seam) ----
  let flyingRow: React.ReactNode = null;
  if (f >= SETTLE_FLY_START && f < T.states.settleLand) {
    const destY = settledY + APP.sectionHeaderH;
    const p = settleP;
    const pos = quad(p, 24, L0.rows.deploy.y, 24 + 74, (L0.rows.deploy.y + destY) / 2 - 10, 24, destY);
    const lift = Math.sin(Math.PI * p);
    flyingRow = (
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: L0.rows.deploy.w,
          transform: `translate3d(${pos.x}px, ${pos.y - cam.scroll}px, 0) rotate(${-2.4 * lift}deg) scale(${1 + 0.055 * lift})`,
          transformOrigin: '50% 50%',
        }}
      >
        <ListRow
          row={deployRow({ selected: true, focused: true })}
          surfaceStyle={{ boxShadow: `0 ${16 * lift}px ${38 * lift}px rgba(0,0,0,${0.38 * lift})` }}
        />
      </div>
    );
  } else if (f >= SNOOZE_FLY_START && f < T.states.snoozeLand) {
    const p = snoozeP;
    const y0 = L1.rows.deploy.y;
    const y1 = L2.rows.deploy.y;
    const pos = quad(p, 24, y0, 24 + 64, (y0 + y1) / 2 - 12, 24, y1);
    const lift = Math.sin(Math.PI * p);
    const dateP = at(f, DATE_ROLL_START, DATE_ROLL_DUR, ease.out);
    flyingRow = (
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: L1.rows.deploy.w,
          transform: `translate3d(${pos.x}px, ${pos.y - cam.scroll}px, 0) rotate(${2.4 * lift}deg) scale(${1 + 0.055 * lift})`,
          transformOrigin: '50% 50%',
        }}
      >
        <ListRow
          row={deployRow({ selected: true, focused: true, date: <RollingDate p={dateP} from="9:00 AM" to="Fri 8:00 AM" /> })}
          surfaceStyle={{ boxShadow: `0 ${16 * lift}px ${38 * lift}px rgba(0,0,0,${0.38 * lift})` }}
        />
      </div>
    );
  }

  // ---- snooze picker overlay (centered in the 900×670 window) ----
  const pickerOpenP = at(f, T.states.pickerOpen, PICKER_OPEN_DUR, ease.out);
  const pickerFade = at(f, T.states.pickerOpen, PICKER_FADE_DUR, ease.linear);
  const pickerCloseP = at(f, T.states.snoozePick, PICKER_CLOSE_DUR, ease.in);
  const pickerVisible = f >= T.states.pickerOpen && f < T.states.snoozePick + PICKER_CLOSE_DUR;
  const pickerOverlay = (
    <>
      {pickerVisible && (
        <div style={{ position: 'absolute', inset: 0, background: '#20251f', opacity: 0.25 * pickerFade * (1 - pickerCloseP) }} />
      )}
      {flyingRow}
      {pickerVisible && (
        <div
          style={{
            position: 'absolute',
            left: 290,
            top: 243.5,
            width: 320,
            transformOrigin: '50% 42%',
            transform: `translateY(${mix(pickerOpenP, 22, 0) + 14 * pickerCloseP}px) scale(${mix(pickerOpenP, 0.78, 1) * (1 - 0.06 * pickerCloseP)})`,
            opacity: pickerFade * (1 - pickerCloseP),
          }}
        >
          <SnoozePicker
            subject="Deploy window"
            highlight={1}
            highlightP={at(f, HIGHLIGHT_START, HIGHLIGHT_DUR, ease.out)}
            press={at(f, T.states.snoozePick, PRESS_DUR, ease.out)}
          />
        </div>
      )}
    </>
  );

  return (
    <Ground color={WORLD.ground}>
      <AbsoluteFill style={{ fontFamily: fonts.inter, color: WORLD.ink }}>
        {/* statement on the ground */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: LINE_TOP,
            display: 'flex',
            justifyContent: 'center',
            transform: `translate3d(${lineIdle.x}px, ${lineIdle.y}px, 0) scale(${lineIdle.scale})`,
            transformOrigin: '50% 50%',
          }}
        >
          <Words
            text={LINE}
            start={T.states.line - from}
            arrive="rise"
            gap={4}
            dur={14}
            style={{ fontSize: 60, fontWeight: 520, letterSpacing: '-0.018em', lineHeight: 1.15, color: WORLD.ink }}
          />
        </div>

        <AppWindow
          scale={cam.s}
          style={{ position: 'absolute', left: cam.x, top: cam.y }}
          overlay={pickerOverlay}
          sidebar={
            <Sidebar
              sections={sections}
              scrollY={cam.scroll}
            />
          }
        >
          <ReaderStage>
            <ReaderThreadCard title={DEPLOY_THREAD.title} messages={DEPLOY_THREAD.messages} toolFocus="reply" />
          </ReaderStage>
        </AppWindow>

        {/* keycaps travel to what they cause */}
        <FlyKey label="e" f={f} start={T.states.line + 4} land={T.states.settleKey} exitEnd={T.states.settleKey + 16} from={[1310, 286]} ctrl={[960, 240]} to={[655, 438]} />
        <FlyKey label="s" f={f} start={T.states.settleLand - 2} land={T.states.snoozeKey} exitEnd={T.states.snoozeKey + 18} from={[1200, 300]} ctrl={[900, 560]} to={[620, 862]} />
        <FlyKey label="2" f={f} start={T.states.snoozeKey + 22} land={T.states.snoozePick} exitEnd={T.states.snoozePick + 18} from={[1400, 500]} ctrl={[1180, 620]} to={[758, 899]} size={64} />
      </AbsoluteFill>
    </Ground>
  );
};

export const statesDuration = T.states.to - T.states.from;

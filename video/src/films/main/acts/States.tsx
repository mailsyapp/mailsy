// Act 2 — States (0:04–0:10) · global frames 240–600.
//
// 240–282  macro on "Deploy window" selected in Open (12 / 3 / 2 / 8); line arrives (f252);
//          e keycap travels to the row and lands (f282).
// 282–354  e settles it: row arcs Open → Settled (f294–354), Open 12→11 and Settled 8→9 roll,
//          camera pulls back to full-ui, row lands selected in Settled.
// 354–414  s keycap lands on the selected row (f366); numbered snooze picker unfolds (f372) in a
//          full-window framing (whole sidebar height in frame, never scrolled); 2 keycap lands on
//          option 2 (f414) with its highlight.
// 414–462  picker closes; row arcs Settled → Snoozed with "Fri 8:00 AM" (the Wednesday picker's
//          option 2); Settled 9→8 and Snoozed 2→3 roll; row lands in Snoozed (f462).
// 462–520  Snoozed result held with the Deploy window thread open; line read.
// 520–562  Handoff to Keyboard's opening state: the selection leaves the Snoozed row and returns
//          to Launch checklist in Open, the reader empties to "No conversation selected", the
//          camera pulls back to the full-window framing and the line leaves; from f562 the
//          sidebar counts (11 / 3 / 3 / 8), selection, empty reader and camera are exactly
//          Keyboard's frame 600.
// Line: "Open. Waiting. Snoozed. Settled." (T.states.line).
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { at, clamp, ease, fonts, Ground, live, logMix, mix, Words } from '../../../kit';
import { T } from '../timeline';
import { WORLD } from '../world';
import {
  APP,
  AppWindow,
  EmptyReader,
  Keycap,
  ListRow,
  ReaderStage,
  ReaderThreadCard,
  SIDE,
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

type Cam = { s: number; x: number; y: number };

// Camera framings: the window top always stays below the statement on the ground. The picker
// and closing framings show the whole window height (sidebar unscrolled: Open at top, Waiting /
// Snoozed / Settled pinned above the footer).
const CAM_MACRO0: Cam = { s: 2.35, x: 222.6, y: 170 };
const CAM_FULL: Cam = { s: 1.26, x: 393, y: 178 };
const CAM_PICKER: Cam = { s: 1.30, x: 375, y: 170 };
const CAM_CLOSE: Cam = { s: 1.28, x: 384, y: 170 };

const mixCam = (a: Cam, b: Cam, p: number): Cam => ({
  s: logMix(p, a.s, b.s),
  x: mix(p, a.x, b.x),
  y: mix(p, a.y, b.y),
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
// Handoff to Keyboard's opening state (all inside States, after the snooze lands).
const HANDOFF_START = T.states.handoff; // 520
const HANDOFF_END = T.states.handoffEnd; // 562
const HANDOFF_CAM_DUR = 36; // 520–556: pull back to the full-window framing
const SELECT_START = HANDOFF_START + 2; // 522
const SELECT_DUR = 28; // 522–550: selection highlight travels Snoozed → Open Launch checklist
const SELECT_END = SELECT_START + SELECT_DUR; // 550
const SELECT_LIFT_DUR = 4;
const SELECT_DECAY_DUR = 8;
const THREAD_OUT_START = HANDOFF_START; // 520
const THREAD_OUT_DUR = 14; // 520–534
const EMPTY_IN_START = HANDOFF_START + 12; // 532
const EMPTY_IN_DUR = 18; // 532–550

// Keyboard's opening camera (T.keyboard.from = 600, base CAM_FULL): identical at frame 600 and
// continues the same idle breath/drift so the last States frames flow into Keyboard.
const keyboardOpeningCam = (f: number): Cam => {
  const t = f - T.keyboard.from;
  const push = Math.exp(0.0022 * (t / 60));
  const breath = 1 + 0.0035 * Math.sin((2 * Math.PI * t) / 210 + 0.6);
  const dx = 1.6 * Math.sin((2 * Math.PI * t) / 190 + 0.3);
  const dy = 1.2 * Math.sin((2 * Math.PI * t) / 170 + 1.1);
  return { s: CAM_FULL.s * push * breath, x: CAM_FULL.x + dx, y: CAM_FULL.y + dy };
};

// Exactly Keyboard's opening sidebar at frame 600 (Launch checklist selected in Open, counts
// 11 / 3 / 3 / 8, Deploy window in Snoozed unselected, no count rolls).
const openingSections = (): SidebarSection[] => [
  {
    id: 'open',
    name: 'Open',
    count: 11,
    icon: 'circle',
    rows: [
      launchRow({
        unread: true,
        selected: true,
        hidden: false,
        style: { transform: 'scale(1)', transformOrigin: '50% 50%', opacity: 1 },
      }),
      budgetRow({ selected: false, style: { transform: 'translateY(0px) scale(1)', transformOrigin: '50% 50%' } }),
    ],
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

  // ---- camera: macro Open row → full → full-window picker → full → close → Keyboard opening ----
  let cam: Cam = CAM_MACRO0;
  if (f >= CAM_PULL_START && f < T.states.pickerOpen) cam = mixCam(CAM_MACRO0, CAM_FULL, at(f, CAM_PULL_START, CAM_PULL_DUR, ease.inOut));
  else if (f >= T.states.pickerOpen && f < T.states.snoozePick) cam = mixCam(CAM_FULL, CAM_PICKER, at(f, T.states.pickerOpen, CAM_SPLIT_DUR, ease.inOut));
  else if (f >= T.states.snoozePick && f < CAM_MACRO1_START) cam = mixCam(CAM_PICKER, CAM_FULL, at(f, T.states.snoozePick, CAM_BACK_DUR, ease.inOut));
  else if (f >= CAM_MACRO1_START) cam = mixCam(CAM_FULL, CAM_CLOSE, at(f, CAM_MACRO1_START, CAM_MACRO1_DUR, ease.inOut));
  const t = f - T.states.from;
  const holdPush = f < CAM_PULL_START ? 0.018 * clamp((f - T.states.from) / (CAM_PULL_START - T.states.from)) : 0.018;
  // Slow push toward the snoozed row through the hold, so the camera is still alive before it pulls back.
  const snoozePushQ = clamp((f - CAM_MACRO1_START) / (HANDOFF_START - CAM_MACRO1_START));
  const holdCam: Cam = {
    s: cam.s * Math.exp(holdPush + 0.016 * snoozePushQ + 0.0022 * Math.sin((2 * Math.PI * t) / 150)),
    x: cam.x + 1.1 * Math.sin((2 * Math.PI * t) / 190) - 8 * snoozePushQ,
    y: cam.y + 0.8 * Math.sin((2 * Math.PI * t) / 170 + 1) + 2 * snoozePushQ,
  };
  const handoffCamP = at(f, HANDOFF_START, HANDOFF_CAM_DUR, ease.inOut);
  cam = handoffCamP > 0 ? mixCam(holdCam, keyboardOpeningCam(f), handoffCamP) : holdCam;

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

  const openLift = at(f, T.states.settleKey, 4, ease.out) * (1 - at(f, T.states.settleKey + 5, 10, ease.out));
  const openScale = 1 + 0.03 * openLift + 0.004 * Math.sin((2 * Math.PI * t) / 80);
  const settledLift = at(f, T.states.snoozeKey, 4, ease.out) * (1 - at(f, T.states.snoozeKey + 5, 10, ease.out));
  const settledScale = 1 + 0.035 * (1 - at(f, T.states.settleLand, 10, ease.out)) + 0.035 * settledLift + 0.004 * Math.sin((2 * Math.PI * t) / 84);
  const snoozedLandP = at(f, T.states.snoozeLand, 10, ease.out);
  const snoozedScale = 1 + 0.045 * (1 - snoozedLandP) + 0.005 * Math.sin((2 * Math.PI * (f - T.states.snoozeLand)) / 74);

  const handoffDone = f >= HANDOFF_END;
  const selectP = at(f, SELECT_START, SELECT_DUR, ease.inOut);
  const selectLift =
    at(f, SELECT_END, SELECT_LIFT_DUR, ease.out) * (1 - at(f, SELECT_END + SELECT_LIFT_DUR, SELECT_DECAY_DUR, ease.out));

  const openRows: ListRowData[] = handoffDone
    ? openingSections()[0].rows
    : f < SETTLE_FLY_START
      ? [
          deployRow({
            selected: true,
            style: { transform: `scale(${openScale})`, transformOrigin: '50% 50%' },
          }),
          launchRow(),
          budgetRow(),
        ]
      : [
          launchRow({
            selected: f >= SELECT_END,
            style: {
              transform: f >= SELECT_END ? `scale(${1 + 0.02 * selectLift})` : `translateY(${APP.rowPitch * (1 - openShift)}px)`,
              transformOrigin: '50% 50%',
            },
          }),
          budgetRow({ style: { transform: `translateY(${APP.rowPitch * (1 - openShift)}px)` } }),
        ];

  const snoozedRows: ListRowData[] = handoffDone
    ? openingSections()[2].rows
    : f < SNOOZE_FLY_START
      ? [meetupRow()]
      : [
          deployRow({
            date: 'Fri 8:00 AM',
            selected: f < SELECT_START,
            hidden: f < T.states.snoozeLand,
            style: f < SELECT_START ? { transform: `scale(${snoozedScale})`, transformOrigin: '50% 50%' } : undefined,
          }),
          meetupRow({ style: { transform: `translateY(${-APP.rowPitch * (1 - snoozeShift)}px)` } }),
        ];

  const settledRows: ListRowData[] =
    handoffDone
      ? openingSections()[3].rows
      : f < SETTLE_FLY_START
        ? [standupRow()]
        : f < SNOOZE_FLY_START
          ? [
              deployRow({
                selected: true,
                hidden: f < T.states.settleLand,
                style: { transform: `scale(${settledScale})`, transformOrigin: '50% 50%' },
              }),
              standupRow({ style: { transform: `translateY(${-APP.rowPitch * (1 - settleShift)}px)` } }),
            ]
          : [standupRow({ style: { transform: `translateY(${APP.rowPitch * (1 - snoozeShift)}px)` } })];

  const settledCount = f < SNOOZE_ROLL_START ? 9 : 8;
  const settledRoll = f < SNOOZE_ROLL_START ? { from: 8, p: settledInP } : { from: 9, p: settledOutP };

  const sections: SidebarSection[] = handoffDone
    ? openingSections()
    : [
        {
          id: 'open',
          name: 'Open',
          count: 11,
          icon: 'circle',
          rows: openRows,
          y: L0.sectionY.open,
          countRoll: f < HANDOFF_START ? { from: 12, p: openRollP } : undefined,
        },
        { id: 'waiting', name: 'Waiting', count: 3, icon: 'send', rows: [approvalRow()], y: waitingY },
        {
          id: 'snoozed',
          name: 'Snoozed',
          count: 3,
          icon: 'alarmClock',
          rows: snoozedRows,
          y: snoozedY,
          countRoll: f < HANDOFF_START ? { from: 2, p: snoozedRollP } : undefined,
        },
        {
          id: 'settled',
          name: 'Settled',
          count: settledCount,
          icon: 'check',
          rows: settledRows,
          y: settledY,
          countRoll: f < HANDOFF_START ? settledRoll : undefined,
        },
      ];

  // Selection highlight travels from the Snoozed Deploy window row back to Launch checklist in Open.
  const selectionHighlight =
    f >= SELECT_START && f < SELECT_END ? (
      <div
        style={{
          position: 'absolute',
          left: L2.rows.launch.x,
          top: mix(selectP, L2.rows.deploy.y + 1, L2.rows.launch.y + 1),
          width: L2.rows.launch.w,
          height: APP.rowH,
          borderRadius: 6,
          background: SIDE.active,
          transform: `scale(${1 + 0.03 * Math.sin(Math.PI * selectP)})`,
          transformOrigin: '50% 50%',
        }}
      />
    ) : null;

  // Reader empties to "No conversation selected" during the handoff.
  const threadOutP = at(f, THREAD_OUT_START, THREAD_OUT_DUR, ease.in);
  const emptyInP = at(f, EMPTY_IN_START, EMPTY_IN_DUR, ease.out);
  const readerNode = handoffDone ? (
    <div style={{ position: 'absolute', inset: 0, opacity: 1, transform: 'translateY(0px)' }}>
      <EmptyReader />
    </div>
  ) : (
    <>
      {threadOutP < 1 && (
        <ReaderStage
          style={{
            opacity: 1 - threadOutP,
            transform: `translateY(${mix(threadOutP, 0, 10)}px)`,
          }}
        >
          <ReaderThreadCard title={DEPLOY_THREAD.title} messages={DEPLOY_THREAD.messages} />
        </ReaderStage>
      )}
      {emptyInP > 0 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            opacity: emptyInP,
            transform: `translateY(${mix(emptyInP, 8, 0)}px)`,
          }}
        >
          <EmptyReader />
        </div>
      )}
    </>
  );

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
          transform: `translate3d(${pos.x}px, ${pos.y}px, 0) rotate(${-2.4 * lift}deg) scale(${1 + 0.055 * lift})`,
          transformOrigin: '50% 50%',
        }}
      >
        <ListRow
          row={deployRow({ selected: true })}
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
          transform: `translate3d(${pos.x}px, ${pos.y}px, 0) rotate(${2.4 * lift}deg) scale(${1 + 0.055 * lift})`,
          transformOrigin: '50% 50%',
        }}
      >
        <ListRow
          row={deployRow({ selected: true, date: <RollingDate p={dateP} from="9:00 AM" to="Fri 8:00 AM" /> })}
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
        {/* statement on the ground (leaves before the handoff lands) */}
        {f < HANDOFF_END && (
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
              leaveAt={T.states.lineOut - from}
              leave="rise"
              leaveDur={8}
              style={{ fontSize: 60, fontWeight: 520, letterSpacing: '-0.018em', lineHeight: 1.15, color: WORLD.ink }}
            />
          </div>
        )}

        <AppWindow
          scale={cam.s}
          style={{ position: 'absolute', left: cam.x, top: cam.y }}
          overlay={pickerOverlay}
          sidebar={<Sidebar sections={sections} scrollY={0} children={selectionHighlight} />}
        >
          {readerNode}
        </AppWindow>

        {/* keycaps travel to what they cause */}
        <FlyKey label="e" f={f} start={T.states.line + 4} land={T.states.settleKey} exitEnd={T.states.settleKey + 16} from={[1310, 286]} ctrl={[960, 240]} to={[655, 438]} />
        <FlyKey label="s" f={f} start={T.states.settleLand - 2} land={T.states.snoozeKey} exitEnd={T.states.snoozeKey + 18} from={[1200, 300]} ctrl={[900, 560]} to={[620, 862]} />
        <FlyKey label="2" f={f} start={T.states.snoozeKey + 22} land={T.states.snoozePick} exitEnd={T.states.snoozePick + 18} from={[1400, 500]} ctrl={[1180, 620]} to={[796, 644]} size={64} />
      </AbsoluteFill>
    </Ground>
  );
};

export const statesDuration = T.states.to - T.states.from;

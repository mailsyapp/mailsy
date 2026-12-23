// Act 4 — Compose (0:21–0:28) · global frames 1260–1680.
//
// 1260–1302  Composer opens out of the sidebar Compose button (WindowOpen curve) while the line
//            arrives (f1272); To field focused with the caret blinking. full-ui.
// 1302–1356  "ada" lands on its cue frames (1302 / typeCue1 1314 / typeCue2 1326); the
//            autocomplete list unfolds from 1326 with Ada Lovelace active (#e8f0fe); an ↵ keycap
//            rides the active row. Camera pushes in to macro on the To field / list.
// 1356–1386  Accept (f1356): the list collapses, To becomes "Ada Lovelace <ada@example.com>, ",
//            focus passes to Subject; camera pulls back to full-ui.
// 1386–1476  Subject "Launch checklist" typed at a believable cadence (subjectStart 1386,
//            subjectCue1 1410, subjectEnd 1452); camera pushes to macro on the composer fields.
//            Attach files dips (f1466); the attachment bar makes room and the rollback-plan.pdf
//            chip pops at f1476 as the camera pulls back to full-ui.
// 1476–1506  Filled fields + chip; full-ui hold.
// 1506–1584  "Draft saved." (plain paragraph, with its period) cuts big in the empty message
//            space and settles into its 16 px paragraph as the camera pushes in and pulls back;
//            body placeholder hidden under the big type.
// 1584–1680  ⌘↵ keycap lands on Send at f1584; Send dips and reads Pending; the inline undo
//            notice ("Message will send in 5 seconds." + Undo) enters. At f1606 the composer
//            card detaches (the content pane shows the reader-empty state). Focus ring lands on
//            the first Open row at f1614. The left-send notice appears at f1628 (counting 5→4
//            one second after send). The detached white composer card lifts and morphs
//            (f1620–1680) into the dark #141414 Inbox tile: 360×320 scaled 1.42 (511.2×454.4,
//            visual radius 22×1.42) centred at (960, 585) — exactly Graphics' first frame (f1680);
//            the app window slides out under it (f1654–1670).
//
// Line: "Drafts save themselves. Undo catches a send." (T.compose.line).
// Sound cues read T.compose (typeStart / typeCue1 / typeCue2 / accept / subjectStart /
// subjectCue1 / subjectEnd / attach / draftSaved / send / focusBack); cue fields added by the
// sound thread fall back to offsets from typeStart / subjectStart so the act works on either
// timeline.
import React from 'react';
import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from 'remotion';
import {
  at,
  clamp,
  ease,
  fonts,
  Ground,
  Icon,
  live,
  logMix,
  mix,
  softShadow,
  useTextWidth,
  Words,
} from '../../../kit';
import { T } from '../timeline';
import { WORLD } from '../world';
import {
  APP,
  AppIcon,
  AppWindow,
  ComposeEditor,
  COMPOSE_LAYOUT,
  Keycap,
  Sidebar,
  UndoSendNotice,
  approvalRow,
  budgetRow,
  deployRow,
  launchRow,
  meetupRow,
  standupRow,
  type RecipientSuggestion,
  type SidebarSection,
} from '../ui';

const LINE = 'Drafts save themselves. Undo catches a send.';
const LINE_TOP = 88;

const OPEN_CURVE = Easing.bezier(0.32, 0, 0.12, 1);

// Cue fields the sound thread adds to T.compose; fall back to relative offsets on the scaffold.
type ComposeCues = typeof T.compose & { typeCue1?: number; typeCue2?: number; subjectCue1?: number };
const CUES_T = T.compose as ComposeCues;
const typeCue1 = CUES_T.typeCue1 ?? T.compose.typeStart + 12;
const typeCue2 = CUES_T.typeCue2 ?? T.compose.typeStart + 24;
const subjectCue1 = CUES_T.subjectCue1 ?? T.compose.subjectStart + 24;

const SUGGESTIONS: RecipientSuggestion[] = [
  { name: 'Ada Lovelace', email: 'ada@example.com' },
  { name: 'Adam Correspondent', email: 'adam@example.com' },
];
const ATTACHMENT = { filename: 'rollback-plan.pdf', size: '1.2 MB' };
const SUBJECT_TEXT = 'Launch checklist';

// "Launch checklist" (16 chars): keys at 1386, 1391, 1396, 1401, 1405, 1410 (subjectCue1),
// pause after the word, 1417 (space), 1421, 1425, 1429, 1433, 1437, 1441, 1445, 1449, 1452.
const SUBJECT_TIMES: number[] = (() => {
  const offsets = [0, 5, 10, 15, 19, 24, 31, 35, 39, 43, 47, 51, 55, 59, 63, 66];
  const start = T.compose.subjectStart;
  const cueOff = subjectCue1 - start;
  const endOff = T.compose.subjectEnd - start;
  return offsets.map((o, i) =>
    Math.round(i <= 5 ? start + (o * cueOff) / 24 : subjectCue1 + ((o - 24) * (endOff - cueOff)) / (66 - 24)),
  );
})();

// Composer card box in window logical coordinates (content pane starts at x=275; 24 px padding).
const COMPOSE_BOX = { x: APP.sidebarW + 24, y: 24, w: COMPOSE_LAYOUT.w, h: COMPOSE_LAYOUT.h, r: 8 };
const COMPOSE_BTN = { x: 235, y: 16, w: 30, h: 30, r: 8 };

// The folder tile Graphics starts on at f1680: 360×320 dark card scaled 1.42 about its centre,
// centred at (960, 585); visual size 511.2 × 454.4 (radius 22 × 1.42).
const TILE = { x: 960, y: 585, w: 360, h: 320, scale: 1.42 };
const TILE_FRAME = {
  x: TILE.x - (TILE.w * TILE.scale) / 2,
  y: TILE.y - (TILE.h * TILE.scale) / 2,
  w: TILE.w * TILE.scale,
  h: TILE.h * TILE.scale,
};

type Cam = { s: number; x: number; y: number };
const CAM_FULL: Cam = { s: 1.26, x: 393, y: 178 };
// Card-only macros: the composer (logical x 299..876) centred at 3.1×; the sidebar and window
// edges sit outside the frame, so no sidebar labels are cut at the edge. Window top stays at
// y=170 below the line.
const MACRO_S = 3.1;
const CAM_MACRO_TOP: Cam = { s: MACRO_S, x: (1920 - 577 * MACRO_S) / 2 - 299 * MACRO_S, y: 170 };
const CAM_SUBJECT: Cam = { s: MACRO_S, x: (1920 - 577 * MACRO_S) / 2 - 299 * MACRO_S, y: 170 };
// Output-big framing: the whole window width at 1.75× (sidebar complete, no cropped labels);
// the message box sits in the right pane where the big "Draft saved." holds.
const CAM_OUTPUT: Cam = { s: 1.75, x: (1920 - 900 * 1.75) / 2, y: 170 };

const mixCam = (a: Cam, b: Cam, p: number): Cam => ({
  s: logMix(p, a.s, b.s),
  x: mix(p, a.x, b.x),
  y: mix(p, a.y, b.y),
});

const baseCam = (f: number): Cam => {
  if (f < 1292) return CAM_FULL;
  if (f < 1322) return mixCam(CAM_FULL, CAM_MACRO_TOP, at(f, 1292, 30, ease.inOut));
  if (f < T.compose.accept) return CAM_MACRO_TOP;
  if (f < 1374) return mixCam(CAM_MACRO_TOP, CAM_FULL, at(f, T.compose.accept, 18, ease.inOut));
  if (f < 1384) return CAM_FULL;
  if (f < 1410) return mixCam(CAM_FULL, CAM_SUBJECT, at(f, 1384, 26, ease.inOut));
  if (f < 1450) return CAM_SUBJECT;
  if (f < T.compose.attach) return mixCam(CAM_SUBJECT, CAM_FULL, at(f, 1450, T.compose.attach - 1450, ease.inOut));
  if (f < T.compose.draftSaved) return CAM_FULL;
  if (f < 1524) return mixCam(CAM_FULL, CAM_OUTPUT, at(f, T.compose.draftSaved, 18, ease.inOut));
  if (f < 1544) return CAM_OUTPUT;
  if (f < 1570) return mixCam(CAM_OUTPUT, CAM_FULL, at(f, 1544, 26, ease.inOut));
  return CAM_FULL;
};

const camAt = (f: number): Cam => {
  const base = baseCam(f);
  const t = f - T.compose.from;
  const push = Math.exp(0.004 * (t / 60) + 0.0018 * Math.sin((2 * Math.PI * t) / 120));
  return {
    s: base.s * push,
    x: base.x + 1.3 * Math.sin((2 * Math.PI * t) / 150),
    y: base.y + 0.9 * Math.sin((2 * Math.PI * t) / 130 + 1),
  };
};

const winToFrame = (cam: Cam, x: number, y: number) => ({ x: cam.x + x * cam.s, y: cam.y + y * cam.s });

const quad = (p: number, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number) => {
  const u = 1 - p;
  return { x: u * u * x0 + 2 * u * p * cx + p * p * x1, y: u * u * y0 + 2 * u * p * cy + p * p * y1 };
};

const ReaderEmpty: React.FC<{ appear: number }> = ({ appear }) => (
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
      opacity: clamp(appear),
      transform: `translateY(${mix(clamp(appear), 6, 0)}px)`,
    }}
  >
    <div
      style={{
        display: 'grid',
        placeItems: 'center',
        padding: 12,
        border: `1px solid ${WORLD.line}`,
        borderRadius: 12,
        background: WORLD.fill,
        boxSizing: 'content-box',
      }}
    >
      <AppIcon name="inbox" size={22} stroke={1.5} color={WORLD.muted} />
    </div>
    <h2 style={{ margin: '13px 0 4px', fontSize: 14, fontWeight: 600, color: WORLD.ink, lineHeight: 1.2 }}>
      No conversation selected
    </h2>
    <p style={{ margin: 0, fontSize: 13, lineHeight: 1.2 }}>Choose a conversation to read it here.</p>
  </div>
);

export const Compose: React.FC<{ from?: number }> = ({ from = T.compose.from }) => {
  const f = useCurrentFrame() + from;
  const { fps } = useVideoConfig();

  const cam = camAt(f);

  // ---- line ----
  const lineIdle = live(f, { fps, drift: 1.1, push: 0.003, roll: 0, seed: 11, start: T.compose.line });
  const lineLeaveLocal = T.compose.focusBack + 16 - from;

  // ---- open from the sidebar Compose button (WindowOpen geometry) ----
  const openDur = 20;
  const openT = clamp((f - T.compose.from) / openDur);
  const opening = f < T.compose.from + openDur;
  const openP = OPEN_CURVE(openT);
  const openPa = OPEN_CURVE(clamp(openT / 0.45));
  const openCx = mix(openP, COMPOSE_BTN.x + COMPOSE_BTN.w / 2, COMPOSE_BOX.x + COMPOSE_BOX.w / 2);
  const openCy = mix(openP, COMPOSE_BTN.y + COMPOSE_BTN.h / 2, COMPOSE_BOX.y + COMPOSE_BOX.h / 2);
  const openSide = mix(openP, Math.sqrt(COMPOSE_BTN.w * COMPOSE_BTN.h), Math.sqrt(COMPOSE_BOX.w * COMPOSE_BOX.h));
  const openAsp = Math.exp(mix(openPa, Math.log(COMPOSE_BTN.w / COMPOSE_BTN.h), Math.log(COMPOSE_BOX.w / COMPOSE_BOX.h)));
  const openCw = Math.max(openSide * Math.sqrt(openAsp), Math.min(COMPOSE_BTN.w, COMPOSE_BOX.w));
  const openCh = Math.max(openSide / Math.sqrt(openAsp), Math.min(COMPOSE_BTN.h, COMPOSE_BOX.h));
  const openS = Math.max(openCw / COMPOSE_BOX.w, openCh / COMPOSE_BOX.h);
  const openFace = 1 - clamp(openT / 0.2);

  // ---- typing "ada" ----
  const adaChars = ['a', 'd', 'a'];
  const adaTimes = [T.compose.typeStart, typeCue1, typeCue2];
  const adaTyped = adaChars.map((c, i) => (f >= adaTimes[i] ? c : '')).join('');
  const accepted = f >= T.compose.accept;
  const toValue = accepted ? 'Ada Lovelace <ada@example.com>, ' : adaTyped;

  // ---- autocomplete list ----
  const listStart = typeCue2;
  const listOpenRaw = at(f, listStart, 18, ease.out);
  const listCollapse = at(f, T.compose.accept - 1, 10, ease.out);
  const suggestOpenP = f >= listStart && listCollapse < 1 ? listOpenRaw * (1 - listCollapse) : 0;
  const suggestActiveP = at(f, listStart + 2, 14, ease.out);

  // ---- subject typing ----
  const subjectValue = SUBJECT_TEXT.split('')
    .map((ch, i) => (f >= SUBJECT_TIMES[i] ? ch : ''))
    .join('');

  // ---- attachment ----
  const attach = T.compose.attach;
  const attachReflow = at(f, attach - 14, 14, ease.out);
  const attachPress = at(f, attach - 10, 3, ease.out) - at(f, attach - 6, 8, ease.out);
  const attachmentAppear = f >= attach ? 1 + 0.3 * (1 - at(f, attach, 10, ease.out)) : 0;

  // ---- focus / caret ----
  const focusTo = f < T.compose.accept + 2;
  const focus: 'to' | 'subject' | null = f >= T.compose.send + 2 ? null : focusTo ? 'to' : 'subject';
  const caretP = 0.35 + 0.65 * (0.5 + 0.5 * Math.cos((2 * Math.PI * (f - T.compose.from)) / 44));

  // ---- "Draft saved." big output -> plain paragraph ----
  const draftSaved = T.compose.draftSaved;
  const statusSpace = at(f, draftSaved, 12, ease.out);
  const outputHold = 38;
  const outputTravel = 24;
  const outputTravelStart = draftSaved + outputHold;
  const outputTravelEnd = outputTravelStart + outputTravel;
  const statusTextOpacity = f >= outputTravelEnd ? 1 : 0;
  const placeholderOpacity = 1 - at(f, draftSaved, 6, ease.out) * (1 - at(f, outputTravelEnd, 8, ease.out));
  const bigTextW = useTextWidth('Draft saved.', { fontFamily: fonts.inter, fontSize: 16, fontWeight: 400, lineHeight: 1.2 });
  const bigSize = 62;
  const bigScaleStart = bigSize / 16;
  const bigP = ease.inOut(clamp((f - outputTravelStart) / outputTravel));
  const bigScale =
    logMix(bigP, bigScaleStart, 1) *
    (1 + 0.05 * (1 - at(f, draftSaved, 10, ease.out))) *
    (1 + 0.03 * clamp((f - draftSaved) / outputHold) * (1 - bigP));
  const bigXFrom = COMPOSE_LAYOUT.outputCenter.x - (bigTextW * bigScaleStart) / 2;
  const bigYFrom = COMPOSE_LAYOUT.outputCenter.y - (19.2 * bigScaleStart) / 2;
  const bigX = mix(bigP, bigXFrom, COMPOSE_LAYOUT.statusText.x);
  const bigY = mix(bigP, bigYFrom, COMPOSE_LAYOUT.statusText.y);
  const showBig = f >= draftSaved && f < outputTravelEnd;
  const bigOutput = showBig ? (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        transformOrigin: '0 0',
        transform: `translate(${bigX}px, ${bigY}px) scale(${bigScale})`,
        fontFamily: fonts.inter,
        fontSize: 16,
        fontWeight: 400,
        lineHeight: '19.2px',
        color: WORLD.ink,
        whiteSpace: 'nowrap',
      }}
    >
      Draft saved.
    </div>
  ) : null;

  // ---- send / undo / detach ----
  const send = T.compose.send;
  const sendPress = at(f, send, 3, ease.out) - at(f, send + 3, 8, ease.out);
  const sendLabel = f < send + 2 ? 'Send' : 'Pending';
  const sendDisabled = f < T.compose.accept || f >= send + 2;
  const undoStart = send + 2;
  const undoSpace = at(f, undoStart, 10, ease.out);
  const undoSeconds = Math.max(1, Math.ceil(5 - (f - send) / 60));
  const detach = T.compose.focusBack - 8; // 1606
  const undoOpacity = 1 - at(f, detach, 8, ease.out);
  const detached = f >= detach;

  // ---- focus returns to the first Open row at focusBack ----
  const rowFocusStart = T.compose.focusBack - 2;
  const rowFocusP = at(f, rowFocusStart, 10, ease.out);
  const rowFocusBreath = 0.84 + 0.16 * Math.sin((2 * Math.PI * (f - T.compose.focusBack)) / 80);
  const rowFocusOpacity = f < rowFocusStart ? 0 : rowFocusP * rowFocusBreath;

  const sections: SidebarSection[] = [
    {
      id: 'open',
      name: 'Open',
      count: 12,
      icon: 'circle',
      rows: [
        deployRow({ selected: true, focused: true, focusOpacity: rowFocusOpacity }),
        launchRow(),
        budgetRow(),
      ],
    },
    { id: 'waiting', name: 'Waiting', count: 3, icon: 'send', rows: [approvalRow()] },
    { id: 'snoozed', name: 'Snoozed', count: 2, icon: 'alarmClock', rows: [meetupRow()] },
    { id: 'settled', name: 'Settled', count: 8, icon: 'check', rows: [standupRow()] },
  ];

  // ---- editor props (shared by the opening overlay, the in-pane composer, and the detached card) ----
  const editor = (extra: { undoOpacity?: number; overlay?: React.ReactNode } = {}) => (
    <ComposeEditor
      to={toValue}
      subject={subjectValue}
      focus={focus}
      caretP={caretP}
      suggestions={SUGGESTIONS}
      suggestOpenP={suggestOpenP}
      suggestActive={0}
      suggestActiveP={suggestActiveP}
      attachment={ATTACHMENT}
      attachmentAppear={attachmentAppear}
      attachReflow={attachReflow}
      attachPress={attachPress}
      status={f >= draftSaved ? 'saved' : null}
      statusSpace={statusSpace}
      statusTextOpacity={statusTextOpacity}
      placeholderOpacity={placeholderOpacity}
      sendLabel={sendLabel}
      sendDisabled={sendDisabled}
      sendPress={sendPress}
      undo={f >= undoStart ? { seconds: undoSeconds } : null}
      undoSpace={undoSpace}
      undoOpacity={extra.undoOpacity ?? undoOpacity}
      overlay={extra.overlay}
    />
  );

  // ---- detached composer card -> dark Inbox folder tile ----
  const camDetach = camAt(detach);
  const box0 = {
    x: camDetach.x + COMPOSE_BOX.x * camDetach.s,
    y: camDetach.y + COMPOSE_BOX.y * camDetach.s,
    w: COMPOSE_BOX.w * camDetach.s,
    h: COMPOSE_BOX.h * camDetach.s,
  };
  const morphStart = detach + 14; // 1620
  const liftP = at(f, detach, 14, ease.out);
  const startBox = {
    x: box0.x - (box0.w * 0.035 * liftP) / 2,
    y: box0.y - (box0.h * 0.035 * liftP) / 2,
    w: box0.w * (1 + 0.035 * liftP),
    h: box0.h * (1 + 0.035 * liftP),
  };
  // Ease-in-out across 1620–1680: lands exactly on the Graphics tile pose at f1680 (and at
  // f1679 is within a tenth of a pixel of it) while still moving through the last frames.
  const morphP = ease.inOut(clamp((f - morphStart) / (T.compose.to - morphStart)));
  const cardCx = mix(morphP, startBox.x + startBox.w / 2, TILE.x);
  const cardCy = mix(morphP, startBox.y + startBox.h / 2, TILE.y);
  const cardW = mix(morphP, startBox.w, TILE_FRAME.w);
  const cardH = mix(morphP, startBox.h, TILE_FRAME.h);
  const whiteOpacity = 1 - at(morphP, 0.2, 0.3, ease.inOut);
  const darkOpacity = at(morphP, 0.4, 0.3, ease.inOut);
  const whiteScale = cardW / COMPOSE_BOX.w;

  // ---- window exit / left-send notice (frame-space toast above the morphing card) ----
  const exitStart = T.compose.focusBack + 40; // 1654
  const exitP = at(f, exitStart, 16, ease.in);
  const windowGone = f >= exitStart + 16;
  const noticeStart = detach + 22; // 1628
  const noticeP = at(f, noticeStart, 10, ease.out);
  const noticeExit = at(f, exitStart, 10, ease.in);

  // ---- keycaps ----
  // Accept: ↵ attached to the active suggestion row (right end), presses at accept, leaves with the list.
  const acceptKeyStart = listStart + 12; // 1338
  const acceptKeyExitStart = T.compose.accept;
  const acceptKeyExitEnd = T.compose.accept + 9;
  const acceptKeyVisible = f >= acceptKeyStart && f <= acceptKeyExitEnd;
  const acceptAppear = at(f, acceptKeyStart, 8, ease.out);
  const acceptExit = at(f, acceptKeyExitStart, acceptKeyExitEnd - acceptKeyExitStart, ease.out);
  const acceptPress = at(f, T.compose.accept, 3, ease.out) * (1 - at(f, T.compose.accept + 4, 8, ease.out));
  // Row 1 centre in window logical coords (input column: x 376..798; list top 153.44 + 4 pad + 21.9).
  const acceptRowX = COMPOSE_BOX.x + COMPOSE_LAYOUT.toInput.x + 422 - 8 - 32 / cam.s;
  const acceptRowY = COMPOSE_BOX.y + COMPOSE_LAYOUT.toInput.y + COMPOSE_LAYOUT.toInput.h + 2 + 4 + 21.9;
  const acceptKeyPos = winToFrame(cam, acceptRowX, acceptRowY);

  // Send: ⌘↵ travels to the Send button and presses at send.
  const sendKeyStart = send - 22; // 1562
  const sendKeyExitStart = send + 4;
  const sendKeyEnd = send + 16;
  const sendKeyVisible = f >= sendKeyStart && f <= sendKeyEnd;
  const sendKeyAppear = at(f, sendKeyStart, 7, ease.out);
  const sendKeyTravel = at(f, sendKeyStart + 3, send - (sendKeyStart + 3), ease.inOut);
  const sendKeyExit = at(f, sendKeyExitStart, sendKeyEnd - sendKeyExitStart, ease.out);
  const sendKeyPress = at(f, send, 3, ease.out) * (1 - at(f, send + 3, 8, ease.out));
  const sendBtnWin = {
    x: COMPOSE_BOX.x + COMPOSE_LAYOUT.sendButton.x,
    y: COMPOSE_BOX.y + COMPOSE_LAYOUT.sendButton.y,
  };
  const sendKeyWin = quad(sendKeyTravel, 640, 420, 705, 614, sendBtnWin.x, sendBtnWin.y);
  const sendKeyPos = winToFrame(cam, sendKeyWin.x, sendKeyWin.y);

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
            start={T.compose.line - from}
            arrive="rise"
            gap={4}
            dur={14}
            leaveAt={lineLeaveLocal}
            leave="rise"
            leaveDur={14}
            style={{ fontSize: 60, fontWeight: 520, letterSpacing: '-0.018em', lineHeight: 1.15, color: WORLD.ink }}
          />
        </div>

        {/* the app window (until it slides out under the forming tile) */}
        {!windowGone && (
          <AppWindow
            scale={cam.s}
            style={{
              position: 'absolute',
              left: cam.x,
              top: cam.y,
              transform: `translateY(${exitP * 1000}px) scale(${mix(exitP, 1, 0.96)})`,
              transformOrigin: '50% 50%',
            }}
            overlay={
              opening ? (
                <div
                  style={{
                    position: 'absolute',
                    left: openCx - openCw / 2,
                    top: openCy - openCh / 2,
                    width: openCw,
                    height: openCh,
                    borderRadius: mix(openP, COMPOSE_BTN.r, COMPOSE_BOX.r),
                    overflow: 'hidden',
                    background: '#ffffff',
                    border: `1px solid ${WORLD.line}`,
                    boxShadow: `0 0 0 1px rgba(255,255,255,0.65) inset, ${softShadow(mix(openP, 1, 4), WORLD.ground)}`,
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      width: COMPOSE_BOX.w,
                      height: COMPOSE_BOX.h,
                      transformOrigin: '0 0',
                      transform: `translate(${openCw / 2 - (COMPOSE_BOX.w / 2) * openS}px, ${openCh / 2 - (COMPOSE_BOX.h / 2) * openS}px) scale(${openS})`,
                    }}
                  >
                    {editor()}
                  </div>
                  {openFace > 0.01 && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        display: 'grid',
                        placeItems: 'center',
                        opacity: openFace,
                        transform: `scale(${Math.min(1.15, 1 + 0.15 * openT)})`,
                      }}
                    >
                      <AppIcon name="compose" size={16} stroke={1.8} color={WORLD.ink} />
                    </div>
                  )}
                </div>
              ) : undefined
            }
            sidebar={<Sidebar sections={sections} />}
          >
            {opening || detached ? (
              <ReaderEmpty appear={detached ? at(f, detach, 10, ease.out) : 1} />
            ) : (
              <div style={{ position: 'absolute', left: 24, top: 24, width: COMPOSE_BOX.w, height: COMPOSE_BOX.h }}>
                {editor({ overlay: bigOutput })}
              </div>
            )}
          </AppWindow>
        )}

        {/* left-send notice (real .undoSendNotice copy/style): a toast above the morphing card */}
        {detached && f >= noticeStart && noticeExit < 1 && (
          <div
            style={{
              position: 'absolute',
              left: cam.x + 888 * cam.s,
              top: cam.y + 12 * cam.s,
              zIndex: 35,
              transformOrigin: '100% 0',
              transform: `translateX(-100%) translateY(${mix(noticeP, -14, 0) + 28 * noticeExit}px)`,
              opacity: clamp(noticeP) * (1 - noticeExit),
            }}
          >
            <div style={{ transform: `scale(${cam.s})`, transformOrigin: '100% 0' }}>
              <UndoSendNotice
                seconds={undoSeconds}
                style={{ boxShadow: '0 6px 18px rgba(37, 44, 28, 0.12)' }}
              />
            </div>
          </div>
        )}

        {/* detached composer card morphing into the dark Inbox folder tile (matches Graphics f1680) */}
        {detached && (
          <div
            style={{
              position: 'absolute',
              left: cardCx - cardW / 2,
              top: cardCy - cardH / 2,
              width: cardW,
              height: cardH,
              zIndex: 30,
            }}
          >
            {whiteOpacity > 0.001 && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: 8 * whiteScale,
                  overflow: 'hidden',
                  opacity: clamp(whiteOpacity),
                  boxShadow: liftP > 0.01 ? softShadow(1 + 3 * liftP, WORLD.ground) : undefined,
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    width: COMPOSE_BOX.w,
                    height: COMPOSE_BOX.h,
                    transformOrigin: '0 0',
                    transform: `scale(${whiteScale})`,
                  }}
                >
                  {editor()}
                </div>
              </div>
            )}
            {darkOpacity > 0.001 && (
              <div
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  width: TILE.w,
                  height: TILE.h,
                  transform: `translate(-50%, -50%) scale(${cardW / TILE.w})`,
                  transformOrigin: '50% 50%',
                  opacity: clamp(darkOpacity),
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
                    boxSizing: 'border-box',
                  }}
                >
                  <Icon name="Inbox" size={42} color={WORLD.side.ink} stroke={1.7} />
                </div>
                <div style={{ fontSize: 44, fontWeight: 600, letterSpacing: '-0.018em', lineHeight: 1 }}>Inbox</div>
              </div>
            )}
          </div>
        )}

        {/* keycaps travel with the controls they cause */}
        {acceptKeyVisible && (
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              transform: `translate3d(${acceptKeyPos.x}px, ${acceptKeyPos.y - 14 * acceptExit}px, 0) translate(-50%, -50%) scale(${mix(acceptAppear, 0.72, 1) * (1 - 0.14 * acceptExit)})`,
              transformOrigin: '50% 50%',
              opacity: clamp(acceptAppear * 2) * (1 - acceptExit),
              zIndex: 40,
            }}
          >
            <Keycap label="↵" size={64} pressed={acceptPress} />
          </div>
        )}
        {sendKeyVisible && (
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              transform: `translate3d(${sendKeyPos.x}px, ${sendKeyPos.y - 18 * sendKeyExit}px, 0) translate(-50%, -50%) scale(${mix(sendKeyAppear, 0.72, 1) * (1 - 0.14 * sendKeyExit)})`,
              transformOrigin: '50% 50%',
              opacity: clamp(sendKeyAppear * 2) * (1 - sendKeyExit),
              zIndex: 40,
            }}
          >
            <Keycap label="⌘↵" size={64} pressed={sendKeyPress} />
          </div>
        )}
      </AbsoluteFill>
    </Ground>
  );
};

export const composeDuration = T.compose.to - T.compose.from;

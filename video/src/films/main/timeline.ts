// Mailsy launch film — the single timeline every act and every sound cue reads.
//
// 30.5 seconds at 60 fps = 1830 frames. Frame numbers here are GLOBAL film frames.
// Each act is also registered as its own composition in src/films.ts: inside an act, add its `from`
// to useCurrentFrame() so the same component works standalone (local frame 0 = global `from`) and
// inside the film's <Sequence from={act.from}>.
//
// Everything below is plain numbers/arithmetic (no helper calls): scripts/frames.mjs reads T,
// JOINS and T.lockup from this file to run `check` and `joins`.
export const FPS = 60;
export const WIDTH = 1920;
export const HEIGHT = 1080;

export const T = {
  fps: FPS,
  width: WIDTH,
  height: HEIGHT,
  end: 1830,
  // Lockup starts at 0:28 (2.5 s to the end — the maximum for a launch film).
  lockup: 1680,

  // Poster frame: the settled cold-open inbox at 3.0 s, held 2.5–4.0 s (1.5 s).
  poster: { at: 180, from: 150, to: 240 },

  // 0:00–0:04 — Cold open: full inbox, chrome slides out, dark sidebar wipes in, rows regroup.
  coldOpen: {
    from: 0,
    to: 240,
    chromeOut: 24,
    sidebarIn: 72,
    regroup: 120,
    line: 36,
    posterFrom: 150,
    posterAt: 180,
  },

  // 0:04–0:10 — States: e settles "Deploy window"; s opens the numbered snooze picker; 2 snoozes it.
  states: {
    from: 240,
    to: 600,
    line: 252,
    settleKey: 282,
    settleMove: 294,
    settleLand: 354,
    snoozeKey: 366,
    pickerOpen: 372,
    snoozePick: 414,
    snoozeLand: 462,
    // Hand the inbox back to Keyboard's opening state: selection leaves the Snoozed row and
    // returns to Launch checklist in Open, the reader empties to "No conversation selected",
    // the camera pulls back to the full-window framing and the statement leaves.
    handoff: 520,
    handoffEnd: 562,
    lineOut: 532,
  },

  // 0:10–0:21 — Keyboard run: j j k, Enter, r, typed reply, ⌘↵, Undo, z, #, v, Shift+U, ?.
  keyboard: {
    from: 600,
    to: 1260,
    line1: 612,
    j1: 642,
    j2: 664,
    k: 686,
    enter: 718,
    reply: 762,
    typeStart: 786,
    // sparse typing cue frames (sound thread): typeStart, typeCue1, typeCue2, typeCue3 — on w, o, t
    typeCue1: 802,
    typeCue2: 818,
    typeCue3: 832,
    typeEnd: 840,
    // Send 0.6 s (36 f) after the last key; the rest of the run shifts 60 f earlier and the
    // shortcut sheet keeps the freed hold for its reading time before the act ends at 1260.
    send: 876,
    undoStart: 882,
    undoEnd: 936,
    undoKey: 942,
    trashKey: 990,
    restoreKey: 1026,
    unreadKey: 1062,
    sheetKey: 1098,
    // The shortcut-sheet line arrives 8 f after the sheet opens (T.keyboard.sheetKey + 8).
    line2: 1106,
  },

  // 0:21–0:28 — Compose: "ada" autocomplete, subject, attachment, Draft saved, ⌘↵, focus returns.
  compose: {
    from: 1260,
    to: 1680,
    line: 1272,
    typeStart: 1302,
    // cue frames for the three "ada" key ticks and two light subject ticks (sound thread)
    typeCue1: 1314,
    typeCue2: 1326,
    typeEnd: 1338,
    accept: 1356,
    subjectStart: 1386,
    subjectCue1: 1410,
    subjectEnd: 1452,
    attach: 1476,
    draftSaved: 1506,
    send: 1584,
    focusBack: 1614,
  },

  // 0:28–0:30.5 — Lockup grows out of the Compose window: icon, wordmark, download line.
  lockupBeat: {
    from: 1680,
    to: 1830,
    icon: 1692,
    wordmark: 1708,
    download: 1730,
  },
} as const;

// Seam joins between acts: the frame the move starts and its length in frames.
// Act threads tune their own seam's length and add internal joins here.
export const JOINS: { at: number; len: number }[] = [
  { at: T.coldOpen.to, len: 18 },
  { at: T.states.handoff, len: T.states.handoffEnd - T.states.handoff },
  { at: T.keyboard.to, len: 18 },
  { at: T.compose.to, len: 24 },
];

// Mailsy launch film — the single timeline every act and every sound cue reads.
//
// 40 seconds at 60 fps = 2400 frames. Frame numbers here are GLOBAL film frames.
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
  end: 2400,
  // Lockup starts at 0:37.5 (2.5 s to the end — the maximum for a launch film).
  lockup: 2250,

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
    out: 570,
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
    // sparse typing cue frames (sound thread): typeStart, typeCue1, typeCue2, typeCue3
    typeCue1: 816,
    typeCue2: 846,
    typeCue3: 876,
    typeEnd: 906,
    send: 936,
    undoStart: 942,
    undoEnd: 996,
    undoKey: 1002,
    trashKey: 1050,
    restoreKey: 1086,
    unreadKey: 1122,
    sheetKey: 1158,
    // The shortcut-sheet line arrives 8 f after the sheet opens (T.keyboard.sheetKey + 8).
    line2: 1166,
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

  // 0:28–0:35 — Native: window on a desktop, macOS / Windows / Linux, keychain lock, AGPL-3.0.
  native: {
    from: 1680,
    to: 2100,
    line: 1692,
    window: 1704,
    platforms: 1788,
    keychain: 1902,
    license: 1998,
  },

  // 0:35–0:37.5 — Claim over the window.
  claim: {
    from: 2100,
    to: 2250,
    line: 2100,
  },

  // 0:37.5–0:40 — Lockup grows out of the window: icon, wordmark, download line.
  lockupBeat: {
    from: 2250,
    to: 2400,
    icon: 2262,
    wordmark: 2278,
    download: 2300,
  },
} as const;

// Seam joins between acts: the frame the move starts and its length in frames.
// Act threads tune their own seam's length and add internal joins here.
export const JOINS: { at: number; len: number }[] = [
  { at: T.coldOpen.to, len: 18 },
  { at: T.states.to, len: 16 },
  { at: T.keyboard.to, len: 18 },
  { at: T.compose.to, len: 52 },
  { at: T.native.keychain, len: 18 },
  { at: T.native.license - 26, len: 20 },
  { at: T.native.to, len: 30 },
  { at: T.claim.to, len: 44 },
];

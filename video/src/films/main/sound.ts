// Sound cues for the film — dry recorded transients placed on the picture's T frames.
// Every cue reads its frame from T (src/films/main/timeline.ts); never hard-code a frame.
// Cinetic rules: transient lands on the visual event, no chime on send, no whoosh, no effect on
// the ending (music only, silent last half-second). Fetch sounds with `node scripts/sfx.mjs`.
// Palette: soft dry click (presses), single key (keyboard), tiny tick (state changes),
// muted low tap (landings; no stable pitch measured, never a bell or chime).
import { db, type Cue } from '../../kit';
import { sfx } from '../../sfx';
import { T } from './timeline';

const key = { ...sfx['mixkit-2533'], maxS: 0.25 };
const click = sfx['kenney-interface-click_001'];
const tick = sfx['kenney-interface-tick_001'];
const tap = sfx['kenney-interface-bong_001'];

export const CUES: Cue[] = [
  // States: e settles "Deploy window"; s opens the snooze picker, 2 picks Tue 9:00 AM.
  { at: T.states.settleKey, ...key, volume: db(-15), rate: 1.0 },
  { at: T.states.settleLand, ...tap, volume: db(-12) },
  { at: T.states.snoozeKey, ...key, volume: db(-15), rate: 0.97 },
  { at: T.states.snoozePick, ...tick, volume: db(-12) },
  { at: T.states.snoozeLand, ...tap, volume: db(-13), rate: 1.03 },

  // Keyboard run: j j k, Enter, r, typed reply, ⌘↵, Undo, z, #, v, Shift+U, ?.
  { at: T.keyboard.j1, ...key, volume: db(-13), rate: 1.0 },
  { at: T.keyboard.j2, ...key, volume: db(-14), rate: 0.96 },
  { at: T.keyboard.k, ...key, volume: db(-12), rate: 1.04 },
  { at: T.keyboard.enter, ...click, volume: db(-15) },
  { at: T.keyboard.reply, ...key, volume: db(-12), rate: 0.99 },
  { at: T.keyboard.typeStart, ...key, volume: db(-18), rate: 0.95 },
  { at: T.keyboard.typeCue1, ...key, volume: db(-16), rate: 1.04 },
  { at: T.keyboard.typeCue2, ...key, volume: db(-16), rate: 0.98 },
  { at: T.keyboard.typeCue3, ...key, volume: db(-15), rate: 1.02 },
  // Send: one dry press + soft land, never a chime.
  { at: T.keyboard.send, ...click, volume: db(-12) },
  { at: T.keyboard.undoStart, ...tap, volume: db(-12) },
  { at: T.keyboard.undoKey, ...key, volume: db(-13), rate: 1.0 },
  { at: T.keyboard.trashKey, ...key, volume: db(-15), rate: 0.96 },
  { at: T.keyboard.restoreKey, ...key, volume: db(-14), rate: 1.03 },
  { at: T.keyboard.unreadKey, ...key, volume: db(-14), rate: 0.98 },
  { at: T.keyboard.sheetKey, ...key, volume: db(-14), rate: 1.01 },

  // Compose: "ada" autocomplete, accept, subject, attachment, Draft saved, ⌘↵, focus back.
  { at: T.compose.typeStart, ...key, volume: db(-14), rate: 0.97 },
  { at: T.compose.typeCue1, ...key, volume: db(-13), rate: 1.03 },
  { at: T.compose.typeCue2, ...key, volume: db(-16), rate: 0.99 },
  { at: T.compose.accept, ...tick, volume: db(-13) },
  { at: T.compose.subjectStart, ...key, volume: db(-15), rate: 1.01 },
  { at: T.compose.subjectCue1, ...key, volume: db(-16), rate: 0.97 },
  { at: T.compose.attach, ...tick, volume: db(-16) },
  { at: T.compose.draftSaved, ...click, volume: db(-13) },
  { at: T.compose.send, ...click, volume: db(-12) },
  { at: T.compose.focusBack, ...tap, volume: db(-12) },

  // Graphics: 0 requests tags gather; three calls collapse into one card.
  { at: T.graphics.zeroTag, ...tick, volume: db(-13) },
  { at: T.graphics.collapse, ...tap, volume: db(-12) },

  // Native: platform marks land; keychain lock closes with one dry click.
  { at: T.native.platforms, ...tick, volume: db(-13) },
  { at: T.native.keychain, ...click, volume: db(-16) },

  // No cues on the claim (f2400) or the lockup (f2550–2700): music only.
];

// Sound cues for the film — empty in the scaffold; the sound thread owns this file.
// Every cue reads its frame from T (src/films/main/timeline.ts); never hard-code a frame.
// Cinetic rules: transient lands on the visual event, no chime on send, no whoosh, no effect on
// the ending (music only, silent last half-second). Fetch sounds with `node scripts/sfx.mjs`.
import type { Cue } from '../../kit';

export const CUES: Cue[] = [];

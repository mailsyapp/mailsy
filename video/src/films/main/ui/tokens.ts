// Layout truth for the Mailsy app window, measured from the 900×670 Electron capture set
// (video/reference/ui-spec.md + video/reference/shots/900x670/). All values are logical px inside
// the 900×670 app window; the film scales the window as one plane into the 1920×1080 frame.
import { WORLD } from '../world';

export const APP = {
  w: 900,
  h: 670,
  sidebarW: 275,
  contentW: 625,
  // sidebar chrome
  headerH: 58,
  footerH: 45,
  scrollPadTop: 2,
  scrollPadBottom: 10,
  // triage list
  sectionHeaderH: 32,
  sectionGap: 8,
  sectionPadX: 12,
  rowPitch: 43.4,
  rowH: 41.4,
  rowMarginLeft: 12,
  // reader pane at 900 px viewport
  readerPad: 24,
  readerStageW: 577,
  readerTop: 22.9,
  readerPadX: 27,
  readerRadius: 22,
  readerMinH: 368.5,
} as const;

/** Dark monochrome sidebar palette (the film's sidebar restyle) with the spec's light hairline roles. */
export const SIDE = {
  bg: WORLD.side.bg,
  surface: WORLD.side.surface,
  ink: WORLD.side.ink,
  inkSoft: WORLD.side.inkSoft,
  muted: WORLD.side.muted,
  line: WORLD.side.line,
  lineSoft: WORLD.side.lineSoft,
  lineStrong: WORLD.side.lineStrong,
  hover: WORLD.side.hover,
  active: WORLD.side.active,
  searchBg: 'rgba(255,255,255,0.035)',
} as const;

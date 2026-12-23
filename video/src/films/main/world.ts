// Mailsy world tokens — the one world the whole film lives in.
//
// Source of truth: src/renderer/src/assets/main.css (reading pane, composer, link accent #1a73e8)
// plus the dark monochrome sidebar palette from the sidebar restyle (commit 938d980).
// The render environment has no system-ui face, so the product's system sans is Inter (fonts.inter).
import { darkUI, fonts, lightUI, softShadow, type Theme } from '../../kit';

export const WORLD = {
  // Ground and light surfaces
  ground: '#f2f3ef', // .email-content canvas around the reader
  paper: '#ffffff', // reader card / reading pane
  ink: '#1a1a1a', // body ink
  inkSoft: '#444746', // secondary body ink
  muted: '#5f6368', // muted labels
  faint: '#9aa0a6', // disabled / meta
  line: '#e4e6e0', // hairline rules
  lineSoft: '#eee',
  lineStrong: '#c8ccc2',
  hover: '#eeefeb',
  active: '#e6e8e2',
  fill: '#f8f9fa', // reader message / toolbar fill
  fillAlt: '#f1f3f4',

  // Dark monochrome sidebar
  side: {
    bg: '#0d0d0d',
    surface: '#141414',
    ink: '#ededed',
    inkSoft: '#c4c4c4',
    muted: '#8f8f8f',
    line: 'rgba(255,255,255,0.10)',
    lineSoft: 'rgba(255,255,255,0.06)',
    lineStrong: 'rgba(255,255,255,0.18)',
    hover: 'rgba(255,255,255,0.04)',
    active: 'rgba(255,255,255,0.08)',
  },

  // Link accent and semantic colours
  accent: '#1a73e8', // links, focus, selected suggestion
  accentSoft: '#e8f0fe',
  accentLine: '#d2e3fc',
  accentWash: '#edf4ff',
  accentDeep: '#173b74',
  send: '#236348', // composer send button
  warnBg: '#fbf3e8',
  warnLine: '#e7d3bb',
  warnInk: '#955a19',
  danger: '#c5221f',
  error: '#b00020',
  tooltip: '#29332c',

  // Type: one sans voice (Inter stands in for system-ui)
  font: fonts.inter,
  weight: { regular: 450, medium: 520, strong: 600 },

  // Radius family from main.css: rows 6, fields 8, panels 9, tiles 12, reader card 22, pills 999
  radius: { row: 6, field: 8, panel: 9, tile: 12, reader: 22, pill: 999 },

  // One light direction: top-lit, soft layered shadows tinted to the ground
  shadow: softShadow(3, '#f2f3ef'),
  light: { direction: 'top', shadow: 'soft, layered, top-lit' },
  texture: 'flat clean ground; hairline rules only, no grain',

  // Brand asset (copied from build/icon.png into public/mailsy/icon.png)
  icon: 'mailsy/icon.png',

  // Demo mailbox cast — the only senders in the film
  cast: [
    { name: 'Ada Lovelace', email: 'ada@example.com' },
    { name: 'Alan Turing', email: 'alan@example.com' },
    { name: 'Grace Hopper', email: 'grace@example.com' },
    { name: 'Morgan Vale', email: 'morgan@example.com' },
    { name: 'Ivy Everett', email: 'ivy@example.com' },
  ],
} as const;

/** Light reading-pane / composer theme for kit <Card>, <Window>, <Chip>, <Row> … */
export const UI: Theme = {
  ...lightUI,
  surface: WORLD.paper,
  ink: WORLD.ink,
  muted: WORLD.muted,
  line: WORLD.line,
  fill: WORLD.fillAlt,
  accent: WORLD.accent,
  accentInk: '#ffffff',
  radius: WORLD.radius.reader,
  font: fonts.inter,
  mono: fonts.mono,
  shadow: softShadow(3, WORLD.ground),
};

/** Dark monochrome sidebar theme for kit <Card>, <Row>, <Chip> … */
export const SIDE: Theme = {
  ...darkUI,
  surface: WORLD.side.surface,
  ink: WORLD.side.ink,
  muted: WORLD.side.muted,
  line: WORLD.side.line,
  fill: WORLD.side.active,
  accent: WORLD.side.ink,
  accentInk: WORLD.side.bg,
  radius: WORLD.radius.row,
  font: fonts.inter,
  mono: fonts.mono,
  shadow: 'none',
};

# Mailsy UI spec — measured from the real renderer

Source: `origin/main` at `498734a` (branch `video/reference`). All values below were read from
`src/renderer/src/assets/main.css` and the renderer components, then checked with computed styles and
bounding boxes in headless Chromium against `fixtures/api-mock.js` (the unmodified renderer from the
verify harness). Captures live in `video/reference/shots/` (1280×720, DSF 1), with a matching
app-window set in `video/reference/shots/900x670/` (900×670, DSF 1), and
`.github/assets/{inbox,compose}.png` (3200×2000 = 1600×1000 @ 2×). The launch film renders in a
1920×1080 @ 60 fps Remotion frame and rebuilds the UI from tokens rather than embedding a captured
viewport, so treat the **900×670** measurements as the app's default-window layout truth and the
1280×720 shots as wider full-state views.

## Window and viewport

- Electron `BrowserWindow` in `src/main/index.ts`: **900 × 670** (`width: 900`, `height: 670`),
  `autoHideMenuBar: true`, `show: false` until `ready-to-show`, no min width/height. The renderer
  fills `100dvh`; the OS title bar reduces the web-contents height slightly on framed platforms.
- CSS breakpoint: `@media (max-width: 700px)` turns `.mail-layout` into two rows
  (`minmax(148px, 42%) minmax(0, 1fr)`) and moves the sidebar border to the bottom.
- At the Electron window width (900 px): sidebar **275 px**, content **625 px**; reader stage 577 px
  wide, card padding 27 px, title 23 px.
- At 1280×720 (capture size): sidebar **360 px**, content **920 px**; reader stage 790 px, card
  padding 36 px, title 30 px.
- At 1600×1000 (README capture): sidebar **360 px**, content **1240 px**; reader stage 790 px,
  card padding 36 px, title 30 px.
- Font family everywhere: `system-ui, sans-serif`; body text 16 px / 400; body color `#1a1a1a`;
  page background `#fff`. Text rendering is the platform system UI font.

## CSS custom properties

All nine are declared **only on `.mail-layout`** (not `:root`). Dialogs (`TriageSnoozePicker`,
`ShortcutsHelp`) are rendered outside `.mail-layout` as siblings of `<main>` and use literal colors
(`#e4e6e0`, `#666b63`, `#242722`, `#eeefeb`), so do not rely on these variables there.

| Property | Value | What uses it |
| --- | --- | --- |
| `--sidebar-bg` | `#f7f7f5` | `.email-sidebar` bg; `.reader-empty > svg` bg; `.triage-section h2` bg; `.triage-section .mail-row-surface` bg; `.reader-tool-group` bg; `.reader-message-toggle:hover` bg; `.reader-card .composer :is(.composerActions, .undoSendNotice, .signatureBar, .linkEdit-actions) button` and `.attachmentBar > button` bg |
| `--sidebar-surface` | `#fff` | `.folder-menu-panel` bg; `.folder-menu-triage` bg; `.reader-card` bg; `.reader-popover` bg |
| `--sidebar-ink` | `#242722` | `.email-sidebar` color; `.reader-empty h2`; `.search-bar input` color + caret-color; hover/expanded color of `.search-clear`, `.sidebar-icon-button`, `.sidebar-scroll > button`, `.mail-row-action`, `.sidebar-footer-button`, `.folder-menu-toggle[aria-expanded='true']`, `.folder-menu-item`, `.triage-section-toggle`, `.triage-more`, `.reader-tool`, `.reader-tool[aria-expanded='true']`; `.email-sidebar .user-label-heading h2`; `.email-sidebar .user-label-heading button:hover`; `.mail-row.selected::before` bg; `.mail-row.unread .mail-row-subject` color; `.email-sidebar .mail-row-actions .star-toggle.starred` color; `.sidebar-footer-button:hover`, `.folder-menu-toggle[aria-expanded='true']` color; `.folder-menu-item[aria-current='page']` color; `.reader-card` color; `.reader-card-header h2` color; `.reader-popover button, .reader-popover label` color; `.reader-message-toggle` color; reader-card composer button color |
| `--sidebar-ink-soft` | `#41463f` | focus-visible outline (`2px solid`) of `.sidebar-icon-button`, `.sidebar-footer-button`, `.folder-menu-item`, `.mail-row-action`, `.search-clear` (offset 1px) and `.mail-row-main` (offset -2px); `.sidebar-scroll > button` color; `.mail-row-subject` color; `.mail-row.unread .mail-row-from` color; `.mail-row-count` color; `.folder-menu-item` color; `.triage-section-toggle` color; `.triage-section .mail-row.unread .mail-row-main::before` bg (unread dot); `.reader-tool` color |
| `--sidebar-muted` | `#666b63` | `.reader-empty` color; `.search-bar-icon`, `.folder-menu-item > svg`, `.folder-menu-label-dot`, `.triage-section-toggle svg`, `.triage-section-toggle small` color; `.search-bar input::placeholder`; `.search-clear`; `.sidebar-icon-button`; `.email-sidebar .user-label-heading button`; `.email-sidebar .snippet`; `.sidebar-scroll > p[role='status']`; `.mail-row-from`; `.mail-row-meta`; `.mail-row-action`; `.sidebar-footer-button, .folder-menu-item` color (the later `.folder-menu-item { color: var(--sidebar-ink-soft) }` wins for menu items); `.folder-menu-labels p, .folder-menu-triage p`; `.triage-section p, .triage-more`; `.reader-popover p`; `.reader-status, .reader-thread-count`; `.reader-message-summary`; `.reader-message time, .reader-message-chevron`; `.reader-recipients` |
| `--sidebar-line` | `#e4e6e0` | `.email-sidebar` border-right; `.reader-empty > svg` border; `.email-sidebar` border-bottom at ≤700px; `.sidebar-scroll > button` border; `.sidebar-footer` border-top; `.folder-menu-panel` border; `.folder-menu-labels, .folder-menu-triage` border-top; `.reader-card` border; `.reader-card-header` border-bottom; `.reader-tool-group` border; `.reader-popover` border; `.reader-message + .reader-message` border-top; `.reader-card .composer` border-top |
| `--sidebar-line-strong` | `#c8ccc2` | `.search-bar:focus-within` inset box-shadow `0 0 0 1px`; `.sidebar-scroll` scrollbar-color (`var(--sidebar-line-strong) transparent`); `.folder-menu-label-dot` bg (when no label color); `.folder-menu-labels input` border; reader-card composer button border |
| `--sidebar-hover` | `#eeefeb` | `.search-bar:focus-within` bg; hover/expanded bg of `.search-clear`, `.sidebar-icon-button`, `.sidebar-scroll > button`, `.mail-row-action`, `.sidebar-footer-button`, `.folder-menu-toggle[aria-expanded='true']`, `.folder-menu-item`, `.triage-section-toggle`, `.triage-more`, `.reader-tool`, `.reader-tool[aria-expanded='true']`; `.mail-row:hover` bg; `.sidebar-footer-button:hover`, `.folder-menu-toggle[aria-expanded='true']` bg; `.triage-section .mail-row:hover .mail-row-surface`, `.triage-section .mail-row:focus-within .mail-row-surface` bg; `.triage-section .mail-row-actions` bg; `.reader-popover button:hover, .reader-popover label:hover` bg; reader-card composer button hover bg |
| `--sidebar-active` | `#e6e8e2` | `.mail-row.selected` bg; `.folder-menu-item[aria-current='page']` bg; `.triage-section .selected .mail-row-surface` bg |

## Layout measurements

### App and sidebar

- `.app`: flex column, height `100dvh`; `.mail-layout`: grid, flex 1, min-height 0,
  `grid-template-columns: clamp(275px, 29vw, 360px) minmax(0, 1fr)`.
  - 900 px viewport → `275px 625px`; 1280 px → `360px 920px`; 1600 px → `360px 1240px`.
- `.email-sidebar`: flex column, min-width/min-height 0, `position: relative; z-index: 1`,
  border-right `1px solid var(--sidebar-line)`, bg `var(--sidebar-bg)`, color `var(--sidebar-ink)`.
- `.sidebar-header`: flex none, align center, gap 2 px, padding **14px 10px 10px 14px**;
  height **58 px** at 1280 (search 34 px + padding). Contains:
  - `.search-bar`: flex 1, align center, gap 8 px, min-width 0, height **34 px**, padding 0 6 px,
    margin-left -6 px, radius 8 px. Focus-within: bg `var(--sidebar-hover)` and inset shadow
    `0 0 0 1px var(--sidebar-line-strong)`. Search icon 15 px / 1.8. Input 14 px, padding 0, no
    border/outline, transparent bg, caret `var(--sidebar-ink)`, placeholder `Search emails…` in
    `var(--sidebar-muted)`. Clear button 22×22, radius 6.
  - `.sidebar-header-actions`: flex gap 2; `.sidebar-icon-button` **30×30**, radius 8, transparent,
    color muted, transition background/color 0.12s ease. Icons: Refresh mail (16 / 1.8), Compose
    (16 / 1.8).
- `.sidebar-scroll`: flex 1, min-height 0, overflow-x hidden / overflow-y auto,
  padding **2px 0 10px**, `scrollbar-color: var(--sidebar-line-strong) transparent`,
  `scrollbar-width: thin`, `scrollbar-gutter: stable`, `overscroll-behavior-x: contain`.
- `.sidebar-footer`: flex none, justify-content space-between, align center,
  padding **7px 12px**, border-top `1px solid var(--sidebar-line)`; height **45 px** at 1280.
  Footer buttons: min-height 30 px, padding 0 7 px, gap 7 px, radius 6 px, font 12 px / 400;
  `Folders` toggle has FolderOpen 15 + ChevronDown 13 (rotates 180° when open); `Sign out` has
  LogOut 15.

### List rows

Triage rows (Inbox sections) and standard folder rows (Drafts, Sent, Trash, Spam, Snoozed, label
views, search) differ:

**Triage row** (`.triage-section .mail-row`):
- `li`: isolation isolate, overflow hidden, margin **1px 0 1px 12px**, radius 6 px;
  `.mail-row-surface` box-sizing border-box, bg `var(--sidebar-bg)` (selected: `var(--sidebar-active)`;
  hover/focus-within: `var(--sidebar-hover)`).
- `.mail-row-main`: grid `minmax(0, 1fr) auto`, align center, gap **7 px**, min-height **38 px**,
  padding **4px 9px 4px 13px**. Measured height **41.4 px** (subject 17.55 + body gap 1 + from 14.85
  + 8 px padding), plus 2 px vertical margin = **43.4 px pitch**.
- Subject: 13 px / 1.35 (17.55 px), weight 400, color `var(--sidebar-ink-soft)`; unread weight 700,
  color `var(--sidebar-ink)`.
- From line: 11 px / 1.35 (14.85 px), weight 400, color `var(--sidebar-muted)`; unread weight 700,
  color `var(--sidebar-ink-soft)`. Snippet is visually hidden (`.mail-row-snippet`,
  `.mail-row-unread` are 1 px clipped) and exposed via the row `title`.
- Meta: flex align center, gap 5 px, padding-top 1 px, 11 px / 1 (11 px), color muted,
  `font-variant-numeric: tabular-nums`, nowrap. Unread count >1 is 10 px, color ink-soft.
- Unread dot: `.mail-row.unread .mail-row-main::before` 4×4, radius 50%, top 11 px, left 5 px,
  bg `var(--sidebar-ink-soft)`.
- Actions: absolute right 5 px, gap 0, padding 0 1 px, radius 5 px, bg `var(--sidebar-hover)`,
  opacity 0 until hover/focus-within; buttons **23×24**, radius 6, color muted, gap 0.
- Selected marker: the usual 2 px left bar is hidden in triage (`display: none`).

**Standard row** (`.mail-row`):
- `li`: flex align center; hover bg `var(--sidebar-hover)`; selected bg `var(--sidebar-active)`;
  selected `::before` 2 px wide, left 0, top/bottom 10 px, radius 2, bg `var(--sidebar-ink)`.
- `.mail-row-main`: grid `minmax(0, 1fr) auto`, align start, gap **10 px**,
  padding **12px 4px 12px 14px**, font inherit, text-align left. Measured height **60.7 px**
  (subject 17.55 + body gap 3 + from 16.2 + 24 px padding).
- Subject 13 px / 1.35; from 12 px / 1.35; meta 11 px / 1; body gap 3 px; same unread weight 700
  and colors as triage.
- Actions: flex none, gap 1 px, padding-right 8 px; buttons **24×24**, radius 6, opacity 0.3
  default, opacity 1 on row hover/focus-within or when starred; starred color ink.
- Folder heading (`.user-label-heading` inside sidebar): margin 0, padding 6px 14px 10px;
  h2 14 px / 600, color ink; delete-label button 11 px, color muted, padding 2px 4px.

### Reader pane

- `.email-content`: flex column, min-width/min-height 0, overflow auto, padding **24 px**;
  when it contains `.reader-stage` or `.reader-empty`: `overflow-x: hidden; background: #f2f3ef`.
  At 1280 it is 920×720; content box 872×672.
- `.reader-stage`: width 100%, max-width **790 px**;
  `margin: clamp(0px, 7vh - 24px, 64px) auto 24px` → 26.4 px top at 720, 22.9 px at 670, 46 px at 1000.
- `.reader-card`: box-sizing border-box, min-height `clamp(330px, 55vh, 540px)` (396 px at 720,
  368.5 px at 670, 540 px at 1000), padding `clamp(20px, 3vw, 36px)` (36 px at 1280/1600,
  27 px at 900), border `1px solid var(--sidebar-line)`, radius **22 px**, bg `#fff`, color ink,
  shadow `0 2px 4px #252c1c08, 0 16px 44px #252c1c0c`.
- `.reader-card-header`: relative, flex wrap, align center, justify-content space-between,
  gap 12px 18px, padding-bottom **21 px**, border-bottom `1px solid var(--sidebar-line)`.
  At 900 px the header wraps to 96 px tall.
- Title `h2`: flex 1 1 208px, margin 0, `font-size: clamp(23px, 2.4vw, 30px)`, weight **700**,
  line-height **1.13**, letter-spacing **-0.035em** (-1.05 px at 30 px), color ink,
  `overflow-wrap: anywhere`. 30 px at 1280/1600, 23 px at 900.
- `.reader-tools-row`: flex, align center, justify-end, wrap, gap 8 px. `.reader-tools`: flex wrap,
  gap 4 px.
- `.reader-snooze-button` (Snooze pill): inline-flex align center, gap 6 px, min-height **34 px**,
  padding 0 12 px, border `1px solid #e7d3bb`, radius **999 px**, bg `#fbf3e8`,
  color `#955a19`, font 12 px / 500; hover bg `#f6e7d2`; disabled opacity 0.5. AlarmClock 15.
- `.reader-tool-group`: flex, gap 2 px, padding 2 px, border `1px solid var(--sidebar-line)`,
  radius 10 px, bg `var(--sidebar-bg)`. `.reader-tool`: **30×30**, grid place-items center, radius
  7 px, transparent, color ink-soft; hover bg hover + ink; disabled opacity 0.4; settle color
  `#236348`; star pressed color `#955a19` with svg fill `#f4d98f`. Tool icons **17 px / 1.75**.
- Message toggle `.reader-message-toggle`: grid `auto auto minmax(0,1fr) auto auto`, align center,
  gap 8 px, width 100%, padding **8px 4px**, radius 7 px, font 13 px; hover bg `var(--sidebar-bg)`;
  latest message gets margin-top 8 px. Avatar **29×29** circle, bg `#e5ede1`, color `#355943`,
  10 px / 700, letter-spacing 0.02em. Summary 13 px muted, ellipsis. Time 12 px muted nowrap.
  Chevron 14 px muted, rotates 180° when expanded.
- `.reader-message-content`: padding **2px 4px 16px**, font 14 px / 1.6 (22.4 px).
  `.reader-recipients`: flex wrap, gap 2px 12px, margin-bottom 18 px, 12 px muted.
  Body iframe: display block, width 100%, border 0; inner document body uses 14 px / 1.6,
  color `#242722`, `img { max-width: 100% !important; height: auto !important }`,
  `table { max-width: 100% !important }`.
  `.readAttachments`: flex wrap, gap 6 px, margin-top 8 px; image previews max-width 100%,
  max-height 420 px, radius 8, border `1px solid #eee`; non-image chips are buttons styled as
  `.attachmentChip` (below), hover border/color `#1a73e8`.
- `.reader-popover` (Labels / More menus): absolute, z-index 1, `inset: calc(100% + 8px) 0 auto auto`,
  flex column, gap 4 px, min-width `min(180px, 85vw)`, max-height 220 px, overflow auto,
  padding 5 px, border `1px solid var(--sidebar-line)`, radius 10 px, bg `#fff`,
  shadow `0 8px 26px #252c1c20`, font 13 px; items padding 7px 8px, gap 8, radius 6, font inherit,
  hover bg `var(--sidebar-hover)`. Label dot 10×10, radius 3, border `1px solid rgba(0,0,0,.25)`.
- `.reader-empty`: grid, justify-items center, align-content center, flex 1, color muted,
  text-align center. Icon box: padding 12 px, border `1px solid var(--sidebar-line)`, radius 12 px,
  bg `var(--sidebar-bg)`; Inbox icon 22 px / 1.5. h2 margin 13px 0 4px, 14 px / 600, color ink;
  p margin 0, 13 px. Copy: `No conversation selected` / `Choose a conversation to read it here.`
  (or `All caught up` / `No more conversations in Open.` when the queue is exhausted).

### Composer

- `.composer`: grid, `grid-template-columns: minmax(0, 1fr)`, gap **8 px**, box-sizing border-box,
  width 100%, max-width 100%, min-width 0, margin-top 12 px, padding **12 px**,
  border `1px solid #ddd`, radius **8 px**, bg `#fff`.
  In the content pane (`ComposeEditor`, `DraftEditor`) `.composer-fill` overrides: flex 1,
  min-height 0, overflow-y auto, margin-top 0, display flex, flex-direction column. Measured at
  1280×720: 872×672 (fills the 920×720 content minus 24 px padding).
- Inside `.reader-card` (reply/forward): `.reader-card .composer` adds margin-top **20 px**,
  padding-top **20 px**, border-top `1px solid var(--sidebar-line)` (other sides stay `#ddd`).
- `.composerFields`: `display: contents`. `.composerField`: grid `56px minmax(0, 1fr)`,
  align start, gap 8 px, min-width 0. To row uses `.composerField-reveal`:
  grid `56px minmax(0, 1fr) auto`, align center. Labels inherit 16 px / 400 (19 px line box).
  `.composerReveal`: flex gap 8; Cc/Bcc buttons have no border/bg/padding, font inherit,
  weight 500, color `#1a73e8`.
- Fill-mode message row: `.composerField-grow` flex 1, min-height 8rem (128 px), display flex,
  align stretch, gap 8 px; its label `span` is `flex: 0 0 56px`, padding-top 8 px.
- Inputs: display block, box-sizing border-box, width 100%, max-width 100%, min-width 0,
  padding **8 px**, font inherit (16 px), height **39 px** measured, UA border
  `2px inset rgb(118, 118, 118)`, radius 0, bg `#fff`, color `#000`. Textarea height 5rem,
  resize vertical.
- `.body-editor`: min-height **120 px** (fill mode: min-height 8rem = 128 px, height auto,
  overflow-y auto, flex 1), border `2px inset rgb(118, 118, 118)`, radius 2 px, box-sizing
  border-box, padding **8 px**, white-space pre-wrap, overflow-wrap/word-break break-word,
  cursor text, bg `#fff`, color `#000`, font inherit 16 px / 400. Placeholder uses
  `::before { content: attr(data-placeholder) }` in `#9aa0a6`; copy `Type your message...`.
  Lists: margin 0, padding-left 2em, disc/decimal; li pre-wrap; blockquote margin 0 0 0 .8ex;
  links `#1a73e8`; inline images max-width 100%, max-height 420 px, radius 4 px.
- `.formattingBar`: grid, gap 6 px, padding-left **64 px** (aligns with the field column).
  `.formattingToolbar`: flex wrap, gap 2 px; buttons **28×28**, padding 0, border 1px solid
  transparent, radius 4 px, transparent, color `#444746`, cursor pointer; hover bg `#f1f3f4`;
  pressed bg `#e8f0fe`, border `#d2e3fc`, color `#1a73e8`. Icons 16 px.
- `.signatureBar, .attachmentBar`: flex wrap, align center, gap **6 px**.
  In the reader-card composer, buttons get padding **6px 10px**, border
  `1px solid var(--sidebar-line-strong)`, radius **7 px**, bg `var(--sidebar-bg)`, color ink,
  font inherit (16 px); hover bg `var(--sidebar-hover)`. Submit Send button: border/bg `#236348`,
  color `#fff`; disabled opacity 0.5.
  In the content-pane fill composer, these buttons are **not** covered by the reader-card rule:
  Signature / Edit signature / Attach files inherit 16 px font (`.signatureBar button`,
  `.attachmentBar button` set `font: inherit`) with global padding 8px 14px, UA `2px outset`
  border, radius 0, bg `#efefef` (measured 39 px tall). Cancel / Send in `.composerActions`
  have no font rule and use the UA 13.333 px Arial font (measured 35 px tall; Cancel 76 px
  wide, Send 64 px wide).
- `.attachmentChip`: inline-flex, align center, gap 6 px, padding **4px 8px**,
  border `1px solid #ddd`, radius **6 px**, bg `#f8f9fa`, font **12 px** / 400, max-width 100%.
  Measured 24 px tall; `fixture-file.pdf 7 B ×` = 148.7 px wide. `.attachmentChip-size` color
  `#5f6368`, nowrap; remove button border 0, bg none, padding 0 2 px, color `#5f6368`,
  line-height 1, font inherit. Error text 12 px; loading status is a plain `p`.
- `.composerActions`: flex, gap 8 px, justify-content flex-end, padding **8px 0**,
  border-top `1px solid #eee`, bg `#fff`.
- Autosave status/error: plain `<p>` in flow (no badge/pill styling), inherited 16 px / 400.
  `Saving draft...` and `Draft saved.` are `role="status"`; `Draft not saved: <message>` and
  `Attachment refresh required: <message>` are `role="alert"`. Only `ComposeEditor` and
  `DraftEditor` render `Draft saved.` (ThreadReplyForm renders only the error). Debounce 1200 ms.
- Drag state `.composer-dragging`: `outline: 2px dashed #1a73e8; outline-offset: -4px;
  background: #f8fbff`; `::before` on `.attachmentBar` shows `Drop files to attach` in 12 px
  `#1a73e8`; children are pointer-events none.

### Recipient autocomplete

- `.recipientAutocomplete`: relative, min-width 0.
- `.recipientSuggestions`: absolute, top `calc(100% + 2px)`, left/right 0, z-index 20,
  max-height **240 px**, margin 0, padding **4 px**, overflow-y auto, list-style none,
  border `1px solid #dadce0`, radius **8 px**, bg `#fff`,
  shadow `0 4px 12px rgb(60 64 67 / 18%)`. Measured 2 options → 98 px tall.
- `.recipientSuggestion`: grid, gap 1 px, padding **7px 8px**, radius 4 px, cursor pointer;
  `.active` bg `#e8f0fe`. Measured 44 px tall per option.
- Name: 13 px / 500, ellipsis, nowrap. Email: 12 px / 400, color `#5f6368`, ellipsis, nowrap.

### Dialogs: snooze picker and shortcuts sheet

Shared `.triage-picker`: box-sizing border-box, width `min(320px, 100vw - 32px)` (shortcuts
overrides to `min(460px, 100vw - 32px)`), padding **16 px**, border `1px solid #e4e6e0`,
radius **12 px**, bg `#fff`, color `#242722`, shadow `0 16px 56px #0005`;
`::backdrop` background `#20251f40`. Centered by the UA `<dialog>` modal. Measured at 1280×720:
snooze picker 320×183, shortcuts sheet 460×441.

- Header: flex, align center, gap 8 px. h2 flex 1, margin 0, font-size **15 px**, weight 700.
  Close button: display grid, padding 4 px (24×24 measured), icon X 16.
- `.triage-picker p`: margin 5px 0 13px, color `#666b63`, font 12 px, ellipsis, nowrap.
- Option button (`.triage-picker > button`): grid `20px minmax(0, 1fr) auto`, align center,
  gap 8 px, width 100%, padding **8 px**, font 13 px, text-align left, radius 6, transparent;
  hover bg `#eeefeb`. Measured 31 px tall.
- kbd: border `1px solid #e4e6e0`, radius 4, color `#666b63`, font inherit 11 px, centered
  (measured 20×15 in picker).
- time: color `#666b63`, font 12 px, `font-variant-numeric: tabular-nums`, text-align right.
- Shortcuts-specific: `.shortcuts-help { width: min(460px, calc(100vw - 32px));
  max-height: min(640px, calc(100vh - 64px)); overflow: auto; }`
  `.shortcuts-groups`: grid `1fr 1fr`, gap **14px 20px**, margin-top 12 px;
  @media ≤480px becomes one column. Section h3: margin 0 0 6px, color `#666b63`,
  font **11 px / 600**, letter-spacing 0.04em, `text-transform: uppercase`.
  `dl { margin: 0 }`; `dl > div`: grid `86px minmax(0, 1fr)`, align baseline, gap 8 px,
  padding 3px 0 (measured 38 px per row); `dt` margin 0; `kbd`: inline-block, min-width **22 px**,
  padding **2px 5px**, border `1px solid #e4e6e0`, radius 4, color `#666b63`, font inherit 11 px,
  centered; `dd`: margin 0, color `#242722`, font 12 px.

### Folder drawer (`.folder-menu`)

- Trigger in sidebar footer: `Folders` button (FolderOpen 15, ChevronDown 13).
- `.folder-menu-panel`: absolute, z-index 3, `bottom: calc(100% + 10px)`, left 0,
  width `min(230px, calc(100vw - 24px))`, max-height `min(420px, calc(100dvh - 80px))`,
  box-sizing border-box, overflow-y auto, overscroll-behavior contain, padding **5 px**,
  border `1px solid var(--sidebar-line)`, radius **9 px**, bg `var(--sidebar-surface)`,
  shadow `0 8px 30px #1a211721`. Measured 230×420 at 1280×720; inner scrollHeight 611 vs
  clientHeight 418 (it scrolls; Triage is sticky at the bottom, Labels scrolls under it).
  At ≤700px it opens downward: `bottom: auto; top: calc(100% + 10px);
  max-height: min(370px, calc(55dvh - 14px))`.
- `.folder-menu-item`: flex, align center, gap 7 px, min-height **30 px**, padding **0 7px**,
  border 0, radius 6 px, transparent, font inherit **12 px**, text-align left, width 100%,
  color `var(--sidebar-ink-soft)`; icon 15 px muted; hover bg `var(--sidebar-hover)` color ink;
  `[aria-current='page']` bg `var(--sidebar-active)` color ink.
- Sections `.folder-menu-labels, .folder-menu-triage`: margin-top 5 px, border-top
  `1px solid var(--sidebar-line)`. Section labels `p`: margin **7px 7px 3px**, color muted,
  font **11 px**. `.folder-menu-triage`: sticky, bottom -5 px, z-index 1, padding-bottom 3 px,
  bg `var(--sidebar-surface)`.
- Counts `small`: margin-left auto, computed **10 px**, color ink-soft.
- Label row: flex align center; label dot **8×8**, margin 0 3px, radius 50%,
  bg `var(--sidebar-line-strong)` (or label color, e.g. `#7627bb` for Receipts); label name
  ellipsis; delete X button 13 px in a 30×30 `.sidebar-icon-button`; `New label` row Plus 15.
  Inline new-label input: width 100%, box-sizing border-box, padding 6 px, border
  `1px solid var(--sidebar-line-strong)`, radius 6 px, font inherit 12 px.

### Tooltips

`.app-tooltip`: fixed, `inset: auto`, margin 0, box-sizing border-box,
max-width `min(230px, calc(100vw - 12px))`, padding **5px 8px**, border 0, radius **6 px**,
bg `#29332c`, color `#fff`, font **12 px / 1.4** (16.8 px), shadow `0 3px 12px #1a21172e`,
animation `tooltip-in 130ms cubic-bezier(0.23, 1, 0.32, 1) both` (from opacity 0,
translateY(-2px) → opacity 1, translateY(0)); reduced-motion disables it. Appears after a
400 ms hover/focus-visible delay, hides 120 ms after pointerout, positioned centered 5 px below
the anchor (above if it would overflow), clamped 6 px from viewport edges.

## Typography per element

| Element / selector | Size | Weight | Line-height | Color / notes |
| --- | --- | --- | --- | --- |
| `body` / app base | 16 px | 400 | normal | `#1a1a1a`, `system-ui, sans-serif` |
| Global `button` (unstyled) | 13.333 px (UA Arial) | 400 | normal | padding 8px 14px, UA border/outset; applies to fill-composer Cancel/Send and other un-styled buttons |
| Search input | 14 px | 400 | normal | `var(--sidebar-ink)`, placeholder `var(--sidebar-muted)` |
| Sidebar icon buttons | icon only | — | — | 30×30, color muted → ink on hover |
| Triage section toggle | 12 px | 600 | normal | inherits `h2` 12/600; color ink-soft |
| Triage section count `small` | 11 px | 400 | normal | muted, tabular-nums |
| Triage empty / load-more text | 12 px | 400 | normal | muted |
| Triage row subject | 13 px | 400 (700 unread) | 1.35 (17.55 px) | ink-soft; unread ink |
| Triage row from | 11 px | 400 (700 unread) | 1.35 (14.85 px) | muted; unread ink-soft |
| Triage row meta/date | 11 px | 400 | 1 (11 px) | muted, tabular-nums, padding-top 1 |
| Triage row unread count | 10 px | 400 | normal | ink-soft |
| Standard row subject | 13 px | 400 (700 unread) | 1.35 (17.55 px) | ink-soft; unread ink |
| Standard row from | 12 px | 400 (700 unread) | 1.35 (16.2 px) | muted; unread ink-soft |
| Standard row meta/date | 11 px | 400 | 1 (11 px) | muted, tabular-nums |
| Sidebar folder heading h2 | 14 px | 600 | normal | ink (padding 6px 14px 10px) |
| Delete label button | 11 px | 400 | normal | muted → ink hover |
| Folder menu toggle / Sign out | 12 px | 400 | normal | muted → ink hover; min-height 30 |
| Folder menu item | 12 px | 400 | normal | ink-soft; current ink on active bg |
| Folder menu section label | 11 px | 400 | normal | muted |
| Folder menu counts `small` | 10 px | 400 | normal | ink-soft |
| Reader title h2 | `clamp(23px, 2.4vw, 30px)` | 700 | 1.13 | ink, letter-spacing -0.035em |
| Reader snooze pill | 12 px | 500 | normal | `#955a19` on `#fbf3e8` |
| Reader thread count / status | 12 px | 400 | normal | muted (margins 16px 0 8px / 16px 0 4px) |
| Reader message toggle | 13 px | 400 | normal | ink; avatar 10 px / 700 `#355943` |
| Reader message time / chevron | 12 px | 400 | normal | muted |
| Reader message content | 14 px | 400 | 1.6 (22.4 px) | ink; recipients 12 px muted |
| Reader popover | 13 px | 400 | normal | ink; items inherit 13 px |
| Reader empty h2 / p | 14 px / 13 px | 600 / 400 | normal | h2 ink; p muted |
| Composer heading h2 | 24 px | 700 | normal | UA h2 margin 19.92px 0; ink in reader-card, `#1a1a1a` in fill |
| Composer labels (To/Cc/Bcc/Subject/Message) | 16 px | 400 | normal (19 px box) | inherit; To/Subject align with inputs, Message span padding-top 8 |
| Cc/Bcc reveal buttons | 16 px | 500 | normal | `#1a73e8` |
| Composer inputs / body editor | 16 px | 400 | normal | `#000` on `#fff`; placeholder `#9aa0a6` |
| Formatting toolbar buttons | icon only | — | — | 28×28, `#444746`; pressed `#1a73e8` |
| Signature/attachment buttons (reader-card) | 16 px | 400 | normal | ink on `#f7f7f5`; 33 px tall; pressed signature weight 600 |
| Signature/attachment buttons (fill composer) | 16 px | 400 | normal | inherit font, `#000` on `#efefef`, UA outset border, 39 px tall |
| Attachment chip | 12 px | 400 | normal | `#1a1a1a` on `#f8f9fa`; size/remove `#5f6368` |
| Composer actions buttons (fill) | 13.333 px (UA Arial) | 400 | normal | 35 px tall; disabled UA opacity |
| Composer actions buttons (reader-card) | 16 px | 400 | normal | 33 px tall; Send white on `#236348` |
| Draft status/error paragraph | 16 px | 400 | normal | plain `<p>`, inherited color |
| Autocomplete name / email | 13 px / 12 px | 500 / 400 | normal | name ink; email `#5f6368` |
| Snooze picker / shortcuts h2 | 15 px | 700 | normal | `#242722` |
| Picker subject `p` | 12 px | 400 | normal | `#666b63`, ellipsis nowrap |
| Picker option | 13 px | 400 | normal | `#242722`; kbd 11 px; time 12 px tabular-nums |
| Shortcuts group h3 | 11 px | 600 | normal | `#666b63`, letter-spacing .04em, uppercase |
| Shortcuts kbd / dd | 11 px / 12 px | 400 | normal | kbd `#666b63`; dd `#242722` |
| Tooltip | 12 px | 400 | 1.4 | white on `#29332c` |

## Focus rings and interaction states

- Sidebar controls — `.sidebar-icon-button:focus-visible`, `.sidebar-footer-button:focus-visible`,
  `.folder-menu-item:focus-visible`, `.mail-row-action:focus-visible`,
  `.search-clear:focus-visible`: `outline: 2px solid var(--sidebar-ink-soft); outline-offset: 1px`.
- Row button — `.mail-row-main:focus-visible`: `outline: 2px solid var(--sidebar-ink-soft);
  outline-offset: -2px`.
- Reader card — `.reader-card button:focus-visible`, `.reader-card-header:focus-visible`:
  `outline: 2px solid #4b7358; outline-offset: 2px`.
- Compose body — `.body-editor:focus`: `outline: 2px auto rgb(0, 95, 204); outline-offset: -2px`
  (measured computed `rgb(0, 95, 204) auto 2px`, offset -2 px). The 2 px inset border remains
  `rgb(118, 118, 118)`.
- Search bar focus — `.search-bar:focus-within`: bg `var(--sidebar-hover)`,
  `box-shadow: inset 0 0 0 1px var(--sidebar-line-strong)`; the input itself has `outline: none`
  and caret `var(--sidebar-ink)`.
- Composer inputs/textarea — UA focus ring; measured `outline: rgb(16, 16, 16) auto 1px`,
  offset 0, border `2px inset rgb(118, 118, 118)`.
- Hover/selected row states: hover bg `var(--sidebar-hover)`, selected bg
  `var(--sidebar-active)`; standard selected row gets the 2 px ink left bar; triage selected row
  has no left bar. Row actions fade from 0.3 (standard) or 0 (triage) to 1 on hover/focus-within.
- Disabled buttons: reader-card Send/composer buttons opacity 0.5; reader tools 0.4; snooze pill 0.5.
- Reduced motion: `.app-tooltip` animation and `.triage-chevron` transition are disabled.

## Exact copy

### Snooze picker (`TriageSnoozePicker.tsx`)

- Dialog `aria-labelledby="triage-picker-title"`; title **`Snooze until`** (15 px / 700);
  header icon AlarmClock 17; close button `aria-label="Cancel snooze"`,
  `data-tooltip="Cancel snooze · Esc"`, X 16.
- Subject line is the row subject verbatim (e.g. `Launch checklist`), 12 px `#666b63`, ellipsis.
- Three preset buttons in order, each with `aria-keyshortcuts` `1`, `2`, `3`, a `<kbd>` showing
  the digit, the label, and a `<time dateTime="ISO">` showing short weekday + clock time
  (e.g. `Thu 8:00 AM`; `Intl.DateTimeFormat(undefined, { weekday: 'short' })` +
  `Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })`):
  1. **`Tomorrow`** — tomorrow at 08:00 local.
  2. **`Later this week`** on Mon/Tue/Wed; **`This weekend`** on Thu/Fri; **`In two days`** on
     Sat/Sun — at 08:00 local on the resolved day.
  3. **`Next week`** — at 08:00 local on the resolved next-week day.
- Exact resolution (`src/renderer/src/lib/snooze.ts`, local time):

  ```
  day = now.getDay()                       // 0 Sun .. 6 Sat
  beforeThursday = day >= 1 && day <= 3
  beforeWeekend  = day === 4 || day === 5
  middleDays     = beforeThursday ? 5 - day : 2
  untilMonday    = (8 - day) % 7 || 7
  morningIn(now, days) = local date +days at 08:00:00.000
  presets = [
    { key: 'tomorrow',  label: 'Tomorrow', at: morningIn(now, 1) },
    { key: 'later',     label: beforeThursday ? 'Later this week'
                       : beforeWeekend  ? 'This weekend' : 'In two days',
                        at: morningIn(now, middleDays) },
    { key: 'next-week', label: 'Next week',
                        at: morningIn(now, Math.max(untilMonday, middleDays + 1)) }
  ]
  shortcut = String(index + 1)             // "1", "2", "3"
  ```

- Captured state on Wed 23 Dec 2026 (local browser time): `1 Tomorrow Thu 8:00 AM`,
  `2 Later this week Fri 8:00 AM`, `3 Next week Mon 8:00 AM`.
- Keyboard: `1`/`2`/`3` choose the preset (ignored with Alt/Ctrl/Meta/Shift, composing, or
  repeat); `Escape` cancels without writing (`choose(null)`); the X button cancels.
- Picker button hover bg `#eeefeb`; kbd border `#e4e6e0`, radius 4, 11 px; time 12 px tabular.

### Shortcuts sheet (`ShortcutsHelp.tsx`)

- Dialog title **`Keyboard shortcuts`** (15 px / 700); close button
  `aria-label="Close keyboard shortcuts"`, `data-tooltip="Close · Esc"`, X 16.
- Four groups in a 2-column grid (DOM titles title case; rendered uppercase 11 px / 600):
  - **Navigate**: `j / k` → `Next / previous conversation`; `Enter / o` → `Open the selected
    conversation`; `?` → `Show keyboard shortcuts`.
  - **Triage**: `e` → `Settle`; `s / b` → `Snooze`; `z` → `Undo the last settle or snooze`;
    `v` → `Restore from Trash`.
  - **Message**: `r` → `Reply`; `a` → `Reply all`; `f` → `Forward`; `c` → `Compose`;
    `Ctrl+↵` → `Send` (on macOS the keycap is `⌘↵`); `#` → `Move to Trash`;
    `Shift+U` → `Mark unread`.
  - **Snooze picker**: `1–3` → `Choose a preset`; `Esc` → `Cancel`.
- `SEND_SHORTCUT_LABEL` is `⌘↵` when `/mac/i.test(navigator.platform)`, else `Ctrl+↵`.
  Send button also carries `aria-keyshortcuts="Control+Enter Meta+Enter"` and tooltip
  `Send · ${SEND_SHORTCUT_LABEL}`.

### Triage sidebar and folder drawer

- Section names: **Open**, **Waiting**, **Snoozed**, **Settled**; icons Circle, Send, AlarmClock,
  Check (15 px). Toggle `aria-label="Toggle <Name>"`, tooltip
  `<Collapse|Expand> <Name>`, count `<small>` (11 px), `+` suffix when more pages exist.
- Empty copy: `No open conversations`, `No conversations waiting for a reply`,
  `No snoozed conversations`, `No settled conversations`. Loading: `Loading…` /
  `Loading more...`. Load-more button: `Load more` for Open, `Load more waiting`,
  `Load more snoozed`, `Load more settled` for the others.
- Folder drawer trigger: text **`Folders`**, tooltip `Mail folders and labels`;
  panel `aria-label="Mail folders"`. Folder items in order: **Inbox, Starred, Snoozed, Important,
  Social, Promotions, Updates, Forums, Drafts, Sent, Spam, Trash, All Mail** with icons
  Inbox, Star, AlarmClock, Flag, Users, Megaphone, Info, MessagesSquare, SquarePen, Send,
  OctagonAlert, Trash2, Mail (15 px). Then **Labels** section (`p` = `Labels`), seeded label
  **Receipts** (purple `#7627bb` dot, count 1, delete button `aria-label="Delete Receipts"`),
  **New label** (Plus 15; opens input `aria-label="Label name"` placeholder `New label`).
  Then sticky **Triage** section (`p` = `Triage`) with **Waiting**, **Snoozed**, **Settled**
  items, `aria-label="<Name> triage"`, counts on the right.
- Sidebar footer: `Folders` and `Sign out` (tooltip `Sign out`); header buttons `Refresh mail`
  and `Compose`; search placeholder `Search emails…`, `aria-label="Search emails"`,
  clear button `aria-label="Clear search"`, tooltip `Clear search`.
- Row action accessible names / tooltips:
  - Triage: `Settle` (`Settle · E`), `Snooze conversation` (`Snooze · S`).
  - Trash: `restore` (`Restore to Inbox · V`). Spam: `not spam` (`Not spam`).
  - Snoozed: `unsnooze` (`Unsnooze`). Drafts: `delete draft` (`Delete draft`).
  - Read toggle: `mark read` / `mark unread` (`Mark read` / `Mark unread`).
  - Star: `Star` / `Unstar` (tooltip same, `aria-pressed`), Hugeicons StarIcon 16.
  - Row `title` is the snippet; unread rows include visually hidden text `Unread`.
  - Row date label (`listDateLabel`): today → time (`9:00 AM`), yesterday → `1d`, <7 days →
    `Nd`, same year → `Mon D` (e.g. `Oct 13`), other year → `Mon YYYY`.

### Reader copy

- Reader tools (aria-label / tooltip): `reply` (`Reply · R`), `reply all`
  (`Reply all · Shift+R`), `forward` (`Forward · F`), `mark as read` / `mark as unread`
  (`Mark read · U` / `Mark unread · U`), `Star conversation` (`Star · A` / `Unstar · A`),
  `settle` (`Settle · E`), `unsnooze` (`Unsnooze · S`), `restore` (`Restore to Inbox · V`),
  `Labels` (`Labels · L`), `More actions` (`More actions · M`).
- Snooze pill: `aria-label="snooze"`, visible text `Snooze`, tooltip `Snooze · S`,
  `aria-keyshortcuts="S"`, AlarmClock 15.
- Popovers: `Apply labels` (group), `More conversation actions` (group); items `delete`,
  `report spam`, `not spam`; empty labels `No user labels yet.`; loading `Loading labels…`.
- Thread count: `N messages in conversation`; loading `Loading email...`;
  sent status `Message sent.`.
- Empty pane: `No conversation selected` / `Choose a conversation to read it here.`; when
  caught up: `All caught up` / `No more conversations in <Open|Waiting|Settled>.`
- Body iframe title: `Email content <messageId>`; recipients lines `To: …`, `Cc: …`,
  `Bcc: …`, `Reply-To: …`.

### Composer copy

- Headings: **`New email`** (toolbar Compose), **`Draft`** (Drafts editor),
  **`Compose email`** (reply/reply-all/forward inside reader).
- Field labels: `To`, `Cc`, `Bcc`, `Subject`, `Message`; reveal links `Cc`, `Bcc`;
  placeholder `Type your message...`.
- Signature: `Signature` (aria-pressed), `Edit signature`, edit label `Signature`,
  textarea placeholder `e.g. Best,\nAda`, `Save signature`.
- Attachments: `Attach files` / `Picking...`; status `Loading attachments...`; failed chip
  buttons `Retry` / `Remove` with aria-labels `Retry <filename>` / `Remove <filename>`;
  remove chip `×` with aria-label `Remove <filename>`; drag hint `Drop files to attach`.
- Actions: `Cancel` / `Close` (after send), `Send` / `Sent`; Draft editor left button is
  lowercase **`delete draft`**. Send title `Send (Ctrl+↵)` / `Send (⌘↵)` on Mac.
- Status/errors: `Saving draft...`, `Draft saved.` (with period; only ComposeEditor and
  DraftEditor render it), `Draft not saved: <error>`, `Attachment refresh required: <error>`,
  `Delete failed: <error>`, `Message sent.`.
- Undo send: `Message will send in N seconds.` (singular `1 second`), button `Undo`;
  left-send notices `Preparing...`, `Sending...`, `Message not sent: <error>`,
  `Sending undone. The message is in Drafts.`, buttons `Open draft`, `Dismiss`;
  region `aria-label="Outgoing messages"`.
- Formatting toolbar `aria-label="Formatting options"`; buttons `Bold` (Ctrl+B),
  `Italic` (Ctrl+I), `Underline` (Ctrl+U), `Link` (Ctrl+K), `Numbered list` (Ctrl+Shift+7),
  `Bulleted list` (Ctrl+Shift+8), `Quote` (Ctrl+Shift+9), `Remove formatting` (Ctrl+\);
  link editor labels `Text to display`, `Web address`, placeholder
  `https://example.com or name@example.com`, buttons `Remove link`, `Cancel link`,
  `Apply link`, error `Enter a valid web address or email.`.

## Icon set

Lucide icons use the `lucide-react` defaults (`strokeWidth = 2`) unless a value is shown;
Hugeicons uses `@hugeicons/react` + `@hugeicons/core-free-icons`.

| Icon | Library | Size(s) / stroke | Where used |
| --- | --- | --- | --- |
| `Search` | lucide | 15 / 1.8 | Sidebar search bar icon |
| `RefreshCw` | lucide | 16 / 1.8 | Refresh mail button; spins 0.7s linear infinite while `.syncing` |
| `SquarePen` | lucide | 16 / 1.8; 15 / 2 | Compose header button; Drafts folder item |
| `X` | lucide | 14 / 2; 13 / 2; 16 / 2 | Clear search; delete-label button; close buttons (snooze picker, shortcuts) |
| `LogOut` | lucide | 15 / 2 | Sign out footer button |
| `Inbox` | lucide | 22 / 1.5; 15 / 2 | Reader empty-state icon; Inbox folder item |
| `FolderOpen` | lucide | 15 / 2 | Folders trigger |
| `ChevronDown` | lucide | 13 / 2; 12 / 2; 14 / 2 | Folders trigger; triage section chevron; reader message chevron |
| `Circle` | lucide | 15 / 2 | Open triage section |
| `Send` | lucide | 15 / 2 | Waiting triage section; Sent folder item |
| `AlarmClock` | lucide | 15 / 2; 15 / 1.8; 14 / 2; 17 / 2 | Snoozed section/folder/triage, snooze pill, row unsnooze, row snooze action, snooze picker header |
| `Check` | lucide | 15 / 2; 14 / 2; 17 / 1.75 | Settled section/triage, row settle action, reader settle tool |
| `Star` | lucide | 17 / 1.75; 15 / 2 | Reader star tool; Starred folder item |
| `Flag` | lucide | 15 / 2 | Important folder item; report spam popover |
| `Users` | lucide | 15 / 2 | Social folder item |
| `Megaphone` | lucide | 15 / 2 | Promotions folder item |
| `Info` | lucide | 15 / 2 | Updates folder item |
| `MessagesSquare` | lucide | 15 / 2 | Forums folder item |
| `Trash2` | lucide | 15 / 2; 15 / 1.8 | Trash folder item + delete popover; row delete draft |
| `Mail` | lucide | 15 / 2; 15 / 1.8; 17 / 1.75 | All Mail folder; row mark-unread; reader mark-unread tool |
| `MailOpen` | lucide | 15 / 1.8; 17 / 1.75 | Row mark-read; reader mark-read tool |
| `Reply` | lucide | 17 / 1.75 | Reader reply tool |
| `ReplyAll` | lucide | 17 / 1.75 | Reader reply-all tool |
| `Forward` | lucide | 17 / 1.75 | Reader forward tool |
| `RotateCcw` | lucide | 17 / 1.75 | Reader unsnooze tool |
| `Undo2` | lucide | 17 / 1.75; 15 / 1.8 | Reader restore tool; row restore / not-spam actions |
| `Tag` | lucide | 17 / 1.75 | Reader Labels tool |
| `Ellipsis` | lucide | 17 / 1.75 | Reader More actions tool |
| `ShieldCheck` | lucide | 15 / 2 | Not spam popover |
| `Plus` | lucide | 15 / 2 | New label row |
| `OctagonAlert` | lucide | 15 / 2 | Spam folder item |
| `Bold`, `Italic`, `Underline`, `Link`, `ListOrdered`, `List`, `TextQuote`, `RemoveFormatting` | lucide | 16 / 2 | Formatting toolbar buttons |
| `StarIcon` | hugeicons | 11 / 1.8; 16 / 1.8 | Row meta starred marker (fill currentColor); row star action (fill currentColor when starred, none otherwise) |

## Reader and composer structure

Reader (`.email-content > .reader-stage > .reader-card`):
1. `.reader-card-header`: `<h2>` subject + `.reader-tools-wrap` → `.reader-tools-row` →
   optional `.reader-snooze-button` pill + `.reader-tools` (three `.reader-tool-group`s:
   reply/reply-all/forward; read/star/settle/unsnooze/restore; Labels/More). Popovers
   `.reader-popover` are absolutely positioned below the toolbar, right-aligned.
2. `.reader-messages`: optional `.reader-thread-count`, then one `.reader-message` per message
   (`.reader-message-toggle` with avatar, sender, summary/address, relative time, chevron;
   expanded `.reader-message-content` with `.reader-recipients`, iframe/pre body, and
   `.readAttachments` chips/previews). Latest message starts expanded.
3. Error paragraphs (`role="alert"`), then `ThreadReplyComposer` (reply/reply-all/forward form
   rendered as `.composer` inside the card, margin-top 20 / padding-top 20 / border-top).

Composer form:
1. `<form class="composer [composer-fill] [composer-dragging]">`; heading `<h2>` (`New email`,
   `Draft`, or `Compose email`).
2. `.composerFields` (`display: contents`):
   - `RecipientFields`: To row `.composerField.composerField-reveal` (label 56 px, combobox,
     Cc/Bcc reveal span) + optional Cc/Bcc `.composerField` rows.
   - Subject `.composerField` (label 56 px + input).
   - `ComposerBody`: `FormattingToolbar` (`.formattingBar`, padded 64 px left to align with
     inputs), `.composerField.composerField-grow` (label `Message` + `.body-editor`),
     `SignatureBar` (`.signatureBar`), `AttachmentChips` (`.attachmentBar`).
3. Status/errors (`Saving draft...`, `Draft saved.`, `Draft not saved: ...`), undo notice,
   `.composerActions` (Cancel/Close + Send), then `Message sent.` after send.
4. Fill mode (New email, Draft) occupies the content pane: `flex: 1; min-height: 0;
   overflow-y: auto; display: flex; flex-direction: column`; message row flexes and the body
   editor scrolls internally. Reply/forward inside the reader card uses the base grid composer
   and is taller than the 720 px viewport (the content pane scrolls).

## Fixture thread list (`fixtures/api-mock.js`)

Default seed (`window.api` starts signed in as `me@example.com`). Sender is the message `from`;
for multi-message threads the UI row shows the distinct sender names (`Alan Turing,
me@example.com`). Snippet is the latest message's snippet; labels are the union of the thread's
message `labelIds`. Dates are UTC fixture dates; `listDateLabel` renders `Oct 13`, `Oct 12`, …,
and the waiting row (now − 1 day) renders `1d`.

| Thread ID | Sender(s) | Subject | Snippet | Labels | Date (UTC) | Folder / notes |
| --- | --- | --- | --- | --- | --- | --- |
| `thread-launch` | Ada Lovelace `<ada@example.com>` | Launch checklist | Final review of the launch checklist before Friday. | `INBOX` | 2026-10-13 09:00 | inbox; body text also has `- freeze scope` / `- tag release` lines |
| `thread-budget` | Grace Hopper `<grace@example.com>` | Q3 budget draft | Attached is the draft budget for Q3 planning. | `INBOX` | 2026-10-12 15:30 | inbox |
| `thread-deploy` | Alan Turing `<alan@example.com>`; me@example.com | Deploy window | Thursday works. Locking it in. | `INBOX` | 2026-10-11 11:00 | inbox; 2 messages: `msg-thread-1` Alan Turing → me, snippet `Can we move the deploy window to Thursday?` (10:00); `msg-thread-2` me → alan@example.com, subject `Re: Deploy window`, snippet `Thursday works. Locking it in.` (11:00) |
| `thread-standup` | Ada Lovelace `<ada@example.com>` | Standup notes | Notes from today, agenda for Friday plus an updated release hour. | `INBOX` | 2026-10-16 10:00 | inbox; To `me@example.com, Ben Franklin <ben@example.com>`; Cc `Nia Chambers <nia@example.com>` |
| `thread-important-1` | Morgan Vale `<morgan@example.com>` | Budget approval needed by Friday | The Q3 numbers need your sign-off before the freeze. | `INBOX`, `IMPORTANT` | 2026-10-05 14:00 | inbox |
| `thread-social-1` | Ivy Everett `<ivy@example.com>` | Weekend meetup photos | Added the shots from Saturday, take a look. | `INBOX`, `CATEGORY_SOCIAL` | 2026-10-03 19:30 | inbox |
| `thread-promotions-1` | Peak Outfitters `<deals@peakoutfitters.example>` | Trail shoes flash sale | Today only: forty percent off the trail line. | `INBOX`, `CATEGORY_PROMOTIONS` | 2026-10-02 10:00 | inbox |
| `thread-updates-1` | Cloud Reports `<reports@cloudmail.example>` | Your storage usage report | September usage stayed within the included tier. | `INBOX`, `CATEGORY_UPDATES` | 2026-10-01 06:00 | inbox |
| `thread-forums-1` | Dev Forum `<notify@devforum.example>` | New reply in your thread | Someone answered your question about retry shapes. | `INBOX`, `CATEGORY_FORUMS` | 2026-09-30 21:15 | inbox |
| `thread-receipts-1` | South Terminal `<receipts@southterminal.example>` | Receipts for March travel | Two receipts attached from the March travel batch. | `INBOX`, `label-receipts` | 2026-10-10 07:30 | inbox; attachments `receipt-a.pdf` 17 B, `receipt-b.pdf` 17 B (chips), `cal-shot.png` 92 B (inline image preview) |
| `thread-wide-img` | Ben Franklin `<ben@example.com>` | Beluga whale photo | Spotted from the ferry, the widest shot I have. | `INBOX` | 2026-10-14 15:00 | inbox; body has 3000×1500 SVG whale + 60×30 SVG stamp |
| `thread-msg-wide-inline` | Ben Franklin `<ben@example.com>` | Wide inline style | Wide-image markup family: Wide inline style. | `INBOX` | 2026-10-14 16:00 | inbox; inline `style="width: 3000px; height: 1500px"` |
| `thread-msg-wide-table` | Ben Franklin `<ben@example.com>` | Wide table layout | Wide-image markup family: Wide table layout. | `INBOX` | 2026-10-14 16:00 | inbox; layout table `width="3000"` |
| `thread-msg-wide-important` | Ben Franklin `<ben@example.com>` | Wide important style | Wide-image markup family: Wide important style. | `INBOX` | 2026-10-14 16:00 | inbox; sender CSS `img { width: 3000px !important }` |
| `thread-waiting-1` | me@example.com | Re: Partnership agreement | Sent the countersigned agreement; waiting on their reply. | `SENT` | now − 1 day | sent; **added for reference captures**; To Ada Lovelace `<ada@example.com>`; classified Waiting (30-day window) |
| `thread-settled-1` | Theo Marsh `<theo@example.com>` | Offsite venue options | Shortlist of venues for the spring offsite. | *(none)* | 2026-10-08 11:00 | folder metadata `inbox`, no `INBOX` label (archived); **added for reference captures**; starts in Settled |
| `thread-draft-1` | me@example.com | Draft: Q4 planning notes | Unsent draft for Q4 planning. | `DRAFT` | 2026-10-14 08:00 | drafts; `draftId: draft-1`; To team@example.com; Cc Grace Hopper `<grace@example.com>`; `inReplyTo`/`references` `<q4-plan-parent@example.com>` |
| `thread-draft-q4` | me@example.com | Draft: Q4 attachments | Draft that carries a stored attachment. | `DRAFT` | 2026-10-15 08:00 | drafts; `draftId: draft-q4`; To team@example.com; attachment `q4.xlsx` 16 B |
| `thread-rotating` | me@example.com | Draft: rotating originals | Draft that carries a stored attachment. | `DRAFT` | 2026-10-15 08:00 | drafts; `draftId: draft-rotating`; To team@example.com; attachments `first.bin` 5 B, `second.bin` 6 B |
| `thread-draft-rich` | me@example.com | Draft: formatted launch notes | Launch is go. Owners and steps below. | `DRAFT` | 2026-10-12 08:00 | drafts; `draftId: draft-rich`; To team@example.com; rich `bodyHtml` (bold, italic, underline, ul, ol, link, blockquote) |
| `thread-spam-1` | Marina Cruise `<no-reply@lottery-wins.example>` | You won a free cruise | Claim your cruise ticket by replying with your bank details. | `SPAM` | 2026-10-15 12:00 | spam |
| `thread-snoozed-1` | Priya Vance `<priya@example.com>` | Vendor pricing follow-up | Bump this once the vendor answers on pricing. | `SNOOZED` | 2026-10-09 09:30 | snoozed; native parked marker (read-only pseudo-label) |
| `thread-snoozed-2` | News Weekly `<news@example.com>` | Newsletter backlog cleanup | Park the weekly roundup until a quiet moment. | `SNOOZED` | 2026-10-07 08:00 | snoozed; native parked marker |

Triage groups for the default fixture (new threads added): **Open 14** (Launch checklist, Q3
budget draft, Deploy window, Standup notes, Budget approval needed by Friday, Weekend meetup
photos, Trail shoes flash sale, Your storage usage report, New reply in your thread, Receipts
for March travel, Beluga whale photo, Wide inline style, Wide table layout, Wide important
style), **Waiting 1** (Re: Partnership agreement), **Snoozed 2** (Vendor pricing follow-up,
Newsletter backlog cleanup), **Settled 1** (Offsite venue options). The mock's triage rule:
exclude `TRASH`/`SPAM`/`DRAFT`; `SNOOZED` or `Snoozed by Mailsy` → Snoozed; latest message
`SENT` → Waiting while latest date + 30 days > now, else Settled; `INBOX` → Open (for default
seed with `triageStartedAt = 0`), else Settled.

Also in the fixture:
- User label `Receipts`: `id: label-receipts`, color `#7627bb` / text `#ffffff`,
  `threadsTotal: 1`, `messagesTotal: 1`; `New label` creates labels (slash-name parents
  included), delete removes the label and its message references.
- Contacts for autocomplete: saved contacts (`source: 'contacts'`) Ada Lovelace
  `<ada@example.com>`, Alan Turing `<alan@example.com>`, Grace Hopper `<grace@example.com>`,
  Cecil Carbon `<cecil@example.com>`; previous correspondents (`source: 'other'`) Adam
  Correspondent `<adam@example.com>`, Ben Franklin `<ben@example.com>`, Nia Chambers
  `<nia@example.com>`, Brook Correspondent `<brook@example.com>`. Ranked prefix/exact/name
  matches, contacts ahead of other correspondents, max 8, deduped by email.
- Picker fixture: `pickAttachments` returns one file `fixture-file.pdf`, size **7 B**
  (`data: 'Zml4dHVyZQ=='`), shown as chip `fixture-file.pdf 7 B ×`.
- `?triage-history` (used only by `triage-sidebar` with the clock fixed at 17 Dec 2026 12:00)
  adds six messages copied from `seed[0]` (Ada Lovelace, to me@example.com, subject = snippet):
  `Historical unread inbox` (90d, `INBOX`, `UNREAD`), `Historical read inbox` (90d, `INBOX`),
  `Historical send 29 days ago` (29d, `SENT`), `Historical send 31 days ago` (31d, `SENT`),
  `Historical answered send` (5d, `SENT`), `Re: Historical answered send` (4d, `[]`). The new
  default Waiting/Settled fixtures are skipped in this mode so its pinned counts
  (Waiting 1, Snoozed 2, Settled 17) stay exact.

## Reference captures

All shots in `video/reference/shots/` are **1280×720** PNGs (DSF 1) captured from the unmodified
renderer with `fixtures/api-mock.js` at `http://127.0.0.1:4317/`. The same 11 states are also in
`video/reference/shots/900x670/` at the Electron window size **900×670** (sidebar 275 px, content
625 px; use that set for default-window layout, the 1280×720 set for wider views).

| File | State |
| --- | --- |
| `inbox-sections.png` | Inbox triage with all four sections and counts: Open 14 (collapsed), Waiting 1 (expanded: Re: Partnership agreement), Snoozed 2 (expanded: Vendor pricing follow-up, Newsletter backlog cleanup), Settled 1 (expanded: Offsite venue options); Launch checklist open in reader. Open is collapsed because at 1280×720 its 14 rows push the bottom sections below the sidebar fold. |
| `row-just-settled.png` | Q3 budget draft settled from Open into Settled (Settled count 1 → 2; Open 13, Waiting 1, Snoozed 2); Settled expanded with Q3 budget draft on top, Offsite venue options below; Launch checklist remains open in reader. |
| `snooze-picker.png` | Launch checklist open; Snooze pill clicked; modal 320×183 centered over dimmed `#20251f40` backdrop: title `Snooze until`, subject `Launch checklist`, options `1 Tomorrow Thu 8:00 AM`, `2 Later this week Fri 8:00 AM`, `3 Next week Mon 8:00 AM`. |
| `snoozed-row.png` | Open 14 collapsed, Waiting 1 collapsed, Snoozed 2 expanded with Vendor pricing follow-up hovered (unsnooze alarm, read, star actions visible) and Newsletter backlog cleanup; Settled 1 collapsed. There is **no per-row snoozed tag** in the renderer; the Snoozed section header (alarm icon + `Snoozed` + count) is the only tag-like marker. |
| `reply-body-focus.png` | Launch checklist open; reply composer (`Compose email`) with To `Ada Lovelace <ada@example.com>`, Subject `Re: Launch checklist`, body focused (2 px auto outline `rgb(0, 95, 204)`, offset -2) containing `Looks good — I'll review before Friday.` and the quoted original below. At 720 height the lower composer controls scroll below the fold. |
| `compose-autocomplete.png` | New email; To input contains `ad`; suggestions listbox open with Ada Lovelace (active `#e8f0fe`) and Adam Correspondent; Subject empty, body placeholder `Type your message...`, Cc/Bcc links, UA-styled Cancel/Send. |
| `attachment-chip.png` | New email with To `ada@example.com`, Subject `Launch checklist notes`, body `Attached the updated checklist.`, chip `fixture-file.pdf 7 B ×`, and `Attach files` button. |
| `draft-saved.png` | New email filled (To `ada@example.com`, Subject `Launch checklist notes`, body `Looks good — I'll review before Friday.`), body focused, plain status paragraph `Draft saved.` under the attachment bar. |
| `shortcuts-sheet.png` | Launch checklist open; `?` opens the `Keyboard shortcuts` dialog (460×441), two columns, uppercase group labels, keycaps, close X focused with 2 px ring. |
| `folder-drawer.png` | Launch checklist open; `Folders` drawer open above the footer (230×420): Inbox through Sent plus sticky Triage group (`Waiting 1`, `Snoozed 2`, `Settled 1`); Labels (`Receipts 1`, `New label`) and Spam/Trash/All Mail are below the panel's scroll fold (scrollHeight 611 vs clientHeight 418). |
| `trash-restore.png` | Launch checklist deleted to Trash; Trash folder open with the row hovered and its restore button hovered, showing tooltip `Restore to Inbox · V`; reader empty state `No conversation selected` / `Choose a conversation to read it here.`. |

README screenshots recaptured from the same restyled renderer at **1600×1000 @ 2× = 3200×2000**
(same flow as `scripts/hires-shot.mjs`): `.github/assets/inbox.png` (Deploy window open, two
messages) and `.github/assets/compose.png` (Launch checklist open with reply composer containing
`Works for me — Thursday it is.`).

## Fixture change and verification note

- Added to `.agents/skills/verify-mailsy/fixtures/api-mock.js` (inside the `else` of the
  `?triage-history` guard): `msg-waiting-1` / `thread-waiting-1` (SENT, now − 1 day → Waiting)
  and `msg-settled-1` / `thread-settled-1` (no labels → Settled). Already present: two native
  snoozed threads (`msg-snoozed-1/2`, `SNOOZED`) and attachment fixtures (`msg-receipts-1`,
  `msg-draft-q4`, `msg-rotating`, `FIXTURE_PICK`).
- All 12 requested journeys pass after the change: `inbox`, `snooze`, `delete-to-trash`,
  `compose-send`, `compose-new`, `contact-autocomplete`, `draft-autosave`, `sidebar`,
  `sidebar-expanded`, `labels`, `reply-all`, `forward-attachments`.
- Full 38-feature suite also passes (37 features against the `VERIFY_MAILSY_MOCK=1` server;
  `sign-in --signed-out` passes against a server started without `VERIFY_MAILSY_MOCK=1` because
  the MOCK=1 server double-injects the fixture and overwrites the driver's signed-out override).

# Mailsy — 30.5 s showcase film beats

## Story

1. **Who:** you, clearing a Monday-morning inbox before a launch.
2. **Want and cost:** you want the launch mail handled and the inbox to mean something; today it is one long pile of rows under stray browser chrome, and every action costs a tab and a mouse trip.
3. **Turn (0:04–0:10, f240–600):** Mailsy wipes its dark sidebar in and sorts the pile into Open / Waiting / Snoozed / Settled; `e` settles "Deploy window" and `s` `2` snoozes it to Fri 8:00 AM while both counts move. The sidebar is never scrolled: Settled stays pinned above the footer in every framing.
4. **Steps (0:10–0:28):** the same inbox is driven entirely from the keyboard — focus, open, reply, send, undo, trash, restore, mark unread, shortcut sheet — then a new reply is composed for Ada with autocomplete, an attachment, a self-saving draft and an undoable send.
5. **Payoff (0:28–0:30.5, f1680–1830):** the Compose window condenses into the Mailsy lockup: app icon, wordmark, download line (2.5 s). The opening pile returns sorted and owned.

**Showcase cut:** this is a 30.5-second showcase; the engineering-internals beat (folder cache / "0 requests", 200 units/sec gauge, 5 s dedupe) is cut, and the Native desktop/keychain/license act and the claim are cut, so the film goes straight from Compose into the end lockup.

**One-sentence test:** You start with a full, unsorted inbox, until Mailsy's dark sidebar wipes in and sorts every row into Open, Waiting, Snoozed and Settled, then you run the whole inbox from the keyboard — settle, snooze, open, reply, send, undo, trash, restore, compose — before the same window condenses into the Mailsy lockup.

## Concept

Concept: one artefact, many verbs, because the film runs on one inbox and one "Deploy window" thread — settled, snoozed, opened, answered, sent, undone, trashed, restored, marked unread — before the same window condenses into the lockup; rejected: before and after, one unbroken camera.

## Devices

- **signature:** the dark sidebar plane. It wipes in from the left at f72, holds the left edge of every inbox frame, carries the Compose window into the lockup (f1680) where the window condenses into the app icon. Each return is a different move: wipe, hold, condense.
- **opening:** hero and the cost — full inbox already moving at frame 0; stray browser chrome slides out (f24); dark sidebar wipes in (f72); rows regroup under Open / Waiting / Snoozed / Settled while counts tick (f120); poster hold f150–240. The browser mock is generic (tab "Inbox", address `mail.example.com`), with no provider name.
- **text arrivals:** masked rise (`Words arrive="rise"`) for the cold-open, states and compose lines; slide for the keyboard lines; cut for the lockup wordmark and download line. Every line is one centred Inter line on the ground (50–78 px, weight 450–550), never on a plate.
- **type treatment:** sentence case, Inter 450–600, 7:1 ink `#1a1a1a` on `#f2f3ef`; accent `#1a73e8` only for the real link in the message body. Focus and selection use the neutral dark selected-row surface and the caret — no blue focus rings or focus borders. Keycaps are real UI chips that travel to the control the key causes; no HUD strip.
- **joins:** carry the row (ColdOpen → States, f240); the States handoff returns selection to Launch checklist in Open, empties the reader and pulls the camera to the full window (f520–562), so States' last frame and Keyboard's first frame are the same state (continuous at f600); the shortcut sheet's Compose row opens the composer (cause and effect, `WindowOpen`, f1260); the Compose window at its outgoing pose becomes the lockup window condensing into the icon (f1680, carry the subject, 24 f).
- **spectacle:** the shortcut sheet (`?`) unfolding over the whole app, f1098–1260 (2.7 s), `panels`: every shortcut group on one screen, camera pulls back to the full app, smallest label ≥ 28 px.
- **output-big:** "Draft saved" in Compose, f1506–1584: the two words cut in large in the composer's clean space and scale down in place into the status paragraph; the camera stays on the full-ui framing.
- **scale jump:** full inbox → macro on the "Deploy window" row at f282–354 (the row at ~4x while it arcs Open → Settled).
- **integrations:** none; the film shows Mailsy's own surfaces. The cold open uses a generic browser inbox, never a branded host mock.
- **ending:** lockup grows out of the Compose window, f1680–1830 exactly 2.5 s: window condenses (f1680–1702), icon f1692, wordmark f1708, download line f1730; music only, no sound effect on the ending.
- **strong moves (one every 3–4 s, 10+):** f72 sidebar wipe; f120 regroup + counts; f294 row arc Open → Settled; f372 numbered snooze picker; f520 selection handoff back to Open; f718 row opens into thread (`RowExpand`); f786 typed reply + caret push (typing ends f840); f876 send + Undo countdown; f942 `z` undo; f1098 shortcut sheet spectacle; f1302 autocomplete (`PickList` adapted); f1476 attachment + f1506 "Draft saved" (`ActionMorph` adapted); f1680 Compose window condenses into the lockup.
- **library picks:** `RowExpand` (f718), `CollapsePill` (f294 / f462, the chosen row lands at its next place), `WindowOpen` (f1260, composer from Compose), `PickList` (f1302, autocomplete), `ActionMorph` (f1506, Draft saved), `SendLaunch` (f1584, send lifts away), `GrowIris` (f1680, lockup growth); the Compose → lockup handoff is a hand-built condense of Compose's outgoing window box into the icon; `StatCount` is **not** used (glass cards are outside this world), `Pointer` is **not** used (keyboard-first). Act threads pick and adapt with `node scripts/frames.mjs library`.

## World tokens

Source: `src/renderer/src/assets/main.css` + dark monochrome sidebar restyle (commit 938d980). Full tokens and kit themes (`UI`, `SIDE`) in `src/films/main/world.ts`; summary at the top of `src/films/main/Film.tsx`.

- ground `#f2f3ef` · paper `#ffffff` · ink `#1a1a1a` · ink-soft `#444746` · muted `#5f6368` · faint `#9aa0a6` · line `#e4e6e0` · fill `#f8f9fa` / `#f1f3f4`
- dark sidebar: bg `#0d0d0d` · surface `#141414` · ink `#ededed` · soft `#c4c4c4` · muted `#8f8f8f` · line `rgba(255,255,255,.10)` / `.06` / `.18` · hover `.04` · active `.08` (selected-row surface)
- accent `#1a73e8` (message-body link only) · send `#236348` · warn `#955a19` on `#fbf3e8` (line `#e7d3bb`) · danger `#c5221f` · error `#b00020` · tooltip `#29332c`
- type: Inter (`fonts.inter`), weights 450 / 520 / 600; lines 50–78 px, poster line 60 px
- radius: row 6 · field 8 · panel 9 · tile 12 · reader card 22 · pill 999
- light: from above, soft layered top-lit shadows (`softShadow(level, '#f2f3ef')`)
- texture: flat clean ground, hairline rules only, no grain
- icon: `public/mailsy/icon.png` (from `build/icon.png`)
- cast: Ada Lovelace, Alan Turing, Grace Hopper, Morgan Vale, Ivy Everett — all `@example.com`

## Poster frame

**Frame 180 (3.0 s), `T.poster.at`** — the settled cold-open inbox, built for real in `src/films/main/Poster.tsx` and registered as composition `poster` (90 f = 1.5 s). Dark monochrome sidebar with Open 12 / Waiting 3 / Snoozed 2 / Settled 8 and the demo cast; white reader card on "Deploy window" (Alan Turing) with the inline link as the only accent blue and the selected row on the neutral dark surface; line "Your inbox, sorted by what it means." on the ground above the window. Held f150–240 (1.5 s) in the cold open; live idle (slow push + drift).

## Timeline (60 fps, global frames; single source `T` in `src/films/main/timeline.ts`)

| Frames | Time | Act file | Composition | What the viewer sees | What moves | Join to next | Line / sound |
|---|---|---|---|---|---|---|---|
| 0–24 | 0:00–0:00.4 | ColdOpen | `full-ui` | Full inbox already moving at frame 0, rows loose under generic browser chrome ("Inbox", `mail.example.com`) | rows drift/scan, camera slow push | chrome slides out | — |
| 24–72 | 0:00.4–0:01.2 | ColdOpen | `stack` | Stray chrome slides out; the unsorted rows read as one pile | chrome exits accelerating, rows stack/tilt | dark sidebar wipes in | line builds from f36 |
| 72–120 | 0:01.2–0:02 | ColdOpen | `macro` | Dark sidebar plane wipes in from the left; search, compose and the first rows settle under it | sidebar wipe (signature), rows slide right | rows regroup | line completes ~f72 |
| 120–150 | 0:02–0:02.5 | ColdOpen | `quantity` | Rows regroup under Open / Waiting / Snoozed / Settled; all four counts tick | rows reflow, counts roll in whole digits | into poster hold | line "Your inbox, sorted by what it means." |
| 150–240 | 0:02.5–0:04 | ColdOpen | `full-ui` | Poster hold: sorted inbox + reading pane; **poster frame 180** | live idle only (push, drift, dot breath) | carry "Deploy window" row into States | music bed carries |
| 240–282 | 0:04–0:04.7 | States | `macro` | "Deploy window" row selected in Open (12 / 3 / 2 / 8) on the neutral surface; line arrives; `e` keycap travels to the row | keycap travel, row lift, counts breathe | key lands on row | line "Open. Waiting. Snoozed. Settled." (f252) |
| 282–354 | 0:04.7–0:05.9 | States | `full-ui` | `e` settles it: row arcs Open → Settled, Open 12→11 and Settled 8→9, row lands in Settled | row arc (macro→full), both counts move, land tail | row is selected in Settled | quiet key tick, row land |
| 354–414 | 0:05.9–0:06.9 | States | `full-ui` | `s` opens the numbered snooze picker (1–4) in a full-window framing with the whole sidebar height in frame; `2` picks Fri 8:00 AM | picker unfolds, keycap `s`/`2` travel, selection highlight | picker closes into row | line held; soft tick |
| 414–462 | 0:06.9–0:07.7 | States | `full-ui` | Row lands in Snoozed with "Fri 8:00 AM"; Settled 9→8, Snoozed 2→3 | row lands, counts move, timestamp arrives | full-window close framing | soft land |
| 462–520 | 0:07.7–0:08.7 | States | `full-ui` | Snoozed row "Fri 8:00 AM" held with the Deploy window thread open; Settled pinned above the footer; line read | slow push, row breath | selection handoff to Open | line held to read |
| 520–562 | 0:08.7–0:09.4 | States | `full-ui` | Handoff to Keyboard's opening state: selection leaves the Snoozed row and returns to Launch checklist in Open; reader empties to "No conversation selected"; camera pulls back to the full-window framing; line leaves | selection highlight travels Snoozed → Open, thread fades out / empty reader in, camera pull-back | Keyboard opening state held | line leaves |
| 562–600 | 0:09.4–0:10 | States | `full-ui` | Keyboard's opening state held: Launch checklist selected in Open, counts Open 11 / Waiting 3 / Snoozed 3 / Settled 8, empty reader, full-window framing | camera idle (same breath/drift as Keyboard) | continuous into Keyboard (same state at f600) | music only |
| 600–642 | 0:10–0:10.7 | Keyboard | `full-ui` | Same inbox state as States' last frame (Launch checklist focused in Open, empty reader, counts 11 / 3 / 3 / 8); line arrives | list idle, camera idle | j moves focus | line "Every action is a key." (f612) |
| 642–718 | 0:10.7–0:12 | Keyboard | `macro` | `j j k` move focus across Open rows | neutral selected surface travels row to row, keycaps ride with it | Enter opens | three dry key ticks (f642/664/686) |
| 718–762 | 0:12–0:12.7 | Keyboard | `full-ui` | Enter opens the thread; row expands into the reading pane (`RowExpand`) | row→reader morph, avatar/subject travel | r puts cursor in body | Enter tick, panel swell |
| 762–786 | 0:12.7–0:13.1 | Keyboard | `macro` | `r` drops the caret into the reply body | keycap r travels to body, caret blinks | typing starts | r tick |
| 786–876 | 0:13.1–0:14.6 | Keyboard | `full-ui` | Short reply typed fast but believably ("Thursday works. Locking it in.", 0.9 s, last key 840); camera pushes in, then a short hold before send | 30 chars over 54 f, caret moves, camera push | ⌘↵ sends | light key ticks on w/o/t (f802/818/832) |
| 876–942 | 0:14.6–0:15.7 | Keyboard | `full-ui` | `⌘↵` sends; the reply appends cleanly in the thread; Undo toast counts down 5→0 (f882–942); camera pulls back gently to the full window (870–902) and holds | send press, message appended, countdown in whole digits | z undoes | **no chime on send**; dry press + soft land |
| 942–990 | 0:15.7–0:16.5 | Keyboard | `full-ui` | `z` pulls the send back (Undo): the toast collapses, the sent message leaves the thread, the composer shows the full reply again at once; `#` trashes it — one stable full-window framing | toast collapses, message leaves, body restored at once, trash slide | row leaves Open | z tick, slide |
| 990–1026 | 0:16.5–0:17.1 | Keyboard | `full-ui` | `#` trashes the thread; the row leaves the list | row slides out, Open count moves | v restores | soft swipe/thud (no whoosh) |
| 1026–1062 | 0:17.1–0:17.7 | Keyboard | `full-ui` | `v` restores the row to Open | row returns along an arc, count moves | Shift+U | v tick, row land |
| 1062–1098 | 0:17.7–0:18.3 | Keyboard | `full-ui` | `Shift+U` marks the row unread (bold subject, unread dot) | dot appears, weight shifts, row lifts | ? opens sheet | Shift+U tick |
| 1098–1260 | 0:18.3–0:21 | Keyboard | `panels` + `spectacle` | `?` opens the shortcut sheet over the app: the whole app on one screen; camera pulls back | sheet unfolds, groups land, camera pull-back | Compose row in sheet opens composer | line "The whole app on one screen." (f1106); breath before cut |
| 1260–1302 | 0:21–0:21.7 | Compose | `full-ui` | Composer opens from the Compose row; To field focused with caret; line arrives; one stable full-ui framing from open through send | `WindowOpen` from row, caret | typing "ada" | line "Drafts save themselves. Undo catches a send." (f1272) |
| 1302–1356 | 0:21.7–0:22.6 | Compose | `full-ui` | Typing "ada" opens autocomplete: Ada Lovelace `ada@example.com` active on the neutral selected-row surface | believable 3-char typing, suggestion list unfolds, highlight | accept | three key ticks, soft pop |
| 1356–1386 | 0:22.6–0:23.1 | Compose | `full-ui` | Accept autocomplete: Ada Lovelace chip sits in To | chip lands, field reflows, caret moves to subject | subject typing | accept tick |
| 1386–1476 | 0:23.1–0:24.6 | Compose | `full-ui` | Subject typed; attachment chip arrives (`rollback-plan.pdf`, f1476) | believable typing, paperclip chip lands | Draft saved | light key ticks, chip pop |
| 1476–1506 | 0:24.6–0:25.1 | Compose | `full-ui` | Attachment chip + filled fields; "Draft saved" begins | chip settles, badge grows in | output-big type | soft badge pop |
| 1506–1584 | 0:25.1–0:26.4 | Compose | `output-big` | "Draft saved" cut big in the composer's clean space and scales down in place into the status paragraph; camera stays full-ui | big type scales down in place, caret idles | ⌘↵ sends | line held; no chime on send |
| 1584–1680 | 0:26.4–0:28 | Compose | `full-ui` | `⌘↵` sends; Undo toast catches it; composer card closes out, window stays on its outgoing pose | composer card exits below the frame, toast counts and leaves | Compose window → lockup condense | dry press, soft land |
| 1680–1830 | 0:28–0:30.5 | Close | `full-ui` | Compose window condenses into the Mailsy lockup: icon (f1692), wordmark "Mailsy" (f1708), download line "Download for macOS, Windows, and Linux." (f1730) | window condense (1680–1702), icon settles, wordmark, download line | end | **music only**, silent last half-second |

## Join test

| Frame | Last subject of A | First subject of B | What is carried | Class | On a beat? |
|---|---|---|---|---|---|
| 72 | Loose inbox rows | Dark sidebar plane | The inbox under the wiping sidebar | Carry the subject / wipe | no |
| 120 | Rows under dark sidebar | Four triage sections | Rows + counts | Cause and effect | no |
| 240 | "Deploy window" row in Open (poster) | Same row, closer (macro) | The row and dark sidebar (≥ 1/6 frame) | Carry the subject | no |
| 520 | Snoozed Deploy window selected + thread open | Launch checklist selected in Open + empty reader, full window | The same inbox list + sidebar plane | Cause and effect (handoff to next Open thread) | no |
| 600 | Focused Open list + empty reader (Open 11 / Waiting 3 / Snoozed 3 / Settled 8) | Same focused Open list + empty reader, same framing | The inbox list, selection, empty reader and camera framing (continuous, no move) | Carry the subject (continuous) | no |
| 1260 | Shortcut sheet, Compose row | Composer opened from it | Compose row → composer | Cause and effect (`WindowOpen`) | no |
| 1680 | Compose window at its outgoing pose (dark sidebar + reader-empty) | Same window box condensing into the lockup icon | The window frame and dark sidebar plane (≥ 1/6 frame) | Carry the subject / cause and effect | yes (lockup on beat) |

Every change of ground (none planned; one world `#f2f3ef` + product surfaces) has no story reason to change; if an act needs a ground change, write it here first.

## Seams, files and T (for act, sound and render threads)

- **Timeline:** `src/films/main/timeline.ts` exports `T` (global frames at 60 fps), `JOINS`, `FPS`, `WIDTH`, `HEIGHT`. `T.end = 1830`, `T.lockup = 1680`, `T.poster = { at: 180, from: 150, to: 240 }`. Never hard-code a frame in an act or cue: add to `T` and import it.
- **World:** `src/films/main/world.ts` exports `WORLD`, `UI` (light theme), `SIDE` (dark theme). Copy the icon from `public/mailsy/icon.png` with `staticFile('mailsy/icon.png')`.
- **Acts:** `src/films/main/acts/<Act>.tsx`; each exports the component and its duration. Component signature is `({ from = T.<act>.from })` and uses `const f = useCurrentFrame() + from`, so it works both standalone (local frame 0 = global `from`) and inside `<Sequence from={act.from}>` in `Film.tsx`. Each act renders its own `<Ground color={WORLD.ground}>` (and any ground it needs) so it can be reviewed alone. Placeholders are in `_placeholder.tsx`; replace them.
- **Compositions (fps 60, 1920×1080) in `src/films.ts`:**

| id | file | global frames | local frames | line(s) |
|---|---|---|---|---|
| `main` | `Film.tsx` | 0–1830 | 0–1829 | full film |
| `poster` | `Poster.tsx` | poster hold 150–240 | 0–89 | "Your inbox, sorted by what it means." |
| `coldOpen` | `acts/ColdOpen.tsx` | 0–240 | 0–239 | (poster placeholder now) |
| `states` | `acts/States.tsx` | 240–600 | 0–359 | "Open. Waiting. Snoozed. Settled." |
| `keyboard` | `acts/Keyboard.tsx` | 600–1260 | 0–659 | "Every action is a key." / "The whole app on one screen." |
| `compose` | `acts/Compose.tsx` | 1260–1680 | 0–419 | "Drafts save themselves. Undo catches a send." |
| `close` | `acts/Close.tsx` | 1680–1830 | 0–149 | "Mailsy. Download for macOS, Windows, and Linux." |

- **Review an act alone:** `node scripts/frames.mjs sheet --film states` (local frames 0–359) or `node scripts/frames.mjs still --film states --frame 42 --full` (local 42 = global 282 = `T.states.settleKey`). The main film's poster frame is `node scripts/frames.mjs still --frame 180 --full`.
- **Joins:** `JOINS` in `timeline.ts` lists the seam moves and internal joins (ColdOpen → States at 240, the States handoff 520–562, Keyboard → Compose at 1260, Compose → lockup at 1680; the 600 boundary is continuous). Add internal joins there; `node scripts/frames.mjs joins` reads `JOINS`.
- **Sound:** `src/films/main/sound.ts` exports `CUES`; `Film.tsx` renders `<Cues cues={CUES} />` and `<Music>`; the bed enters at `T.coldOpen.line` (f36), lifts on the lockup (f1680) and lasts to f1830 (`fit --hit 1680 --len 1830 --enter 36 --fps 60` → `startFrom 177.81`). No chime on send, no whoosh, no typing bursts, no effect on the ending, silent last half-second.
- **Cinetic hard rules for every act:** no linear motion; nothing fully still (idle on every hold); 60 fps; exponential curves; keycap travels with the action it causes (never a HUD strip); no generated images; UI rebuilt in code from kit components + Mailsy tokens, never a screen recording; no sound effect on the ending; lockup 1680–1830 only; keep the frame 8 % safe margin for lines.

## Polish passes (viewer notes, act + render threads)

| frame | what is wrong | the fix | re-checked on |
|---|---|---|---|
| 180 / 240–600 / 600–1260 / 1260–1680 | blue focus rings and borders read as tab focus (Reply tool, selected rows, composer fields, autocomplete) | removed every accent focus ring/border; focus and selection use the neutral dark selected-row surface and the caret; accent blue stays only on the message-body link | final stills 180, 390, 500, 840, 1010, 1320, 1520, 1640 |
| 354–600 | States sidebar scrolled in picker/closing framings, lifting Waiting/Snoozed/Settled and leaving empty space under Settled | removed sidebar scroll; picker and closing use full-window framings (1.30 / 1.28, top 170) with Open at top and Settled pinned above the footer | final stills 390, 414, 500, 599 |
| 786–840 | reply typing took 1.9 s | retimed the 30 characters to 54 f (0.9 s, last key 840) with short pauses; sound ticks moved to w/o/t at 802/818/832 | final still 840 |
| send–unread | camera bounced composer → thread → composer → undo → composer → full → side macro | held the composer through send, one gentle pull-back to full (870–902), then held full through undo, trash, restore, unread | final stills 920, 942, 1000, 1062 |
| 0–240 | browser mock named a provider | generic inbox tab "Inbox" and address `mail.example.com`; no provider name in the film | final still 10 |
| 1260–1680 | Compose camera cycled into To, Subject and Draft saved macros | one stable full-ui framing with the slow drift from open through send; "Draft saved" scales down in place | final stills 1320, 1520, 1600, 1640 |
| 1680–1830 | Native act (1680–2100) and claim (2100–2250) made the film 40 s; lockup started on a separate desktop window | removed Native and claim; Close starts from Compose's outgoing window box (no jump) and condenses into the icon/wordmark/download line; film ends at 1830 (30.5 s); music re-fit at hit 1680 | final stills 1679, 1680, 1700, 1820; joins 1680 |
| 462–600 / 598–600 | States ended on Snoozed row + Deploy thread in a macro framing; Keyboard started on Open Launch checklist + empty reader, jumping at f600 | handoff 520–562 inside States: selection highlight returns to Launch checklist in Open, reader empties to "No conversation selected", camera pulls to full-window framing, line leaves; from f562 counts / selection / reader / camera equal Keyboard's frame 600 | full stills 522, 532, 540, 550, 562, 598, 599, 600 |
| 840–1158 | 1.6 s wait between the last typed key (840) and ⌘↵ send (936) | send moved to 876 (0.6 s after typing); undo notice 882–942, undo 942, trash 990, restore 1026, unread 1062, sheet 1098–1260 (line 1106); typing and sound ticks unchanged | full stills 840, 876, 884, 892, 920, 936, 942 |
| 876–1026 | sent reply flew as a chip into the thread and undo flew back and refilled the body character by character | removed both flights and the character refill: reply appends in the thread at send (876), leaves at undo (942), composer shows the full reply at once; notice collapse, copy, counts and keycaps kept | full stills 876, 892, 920, 942, 944, 948, 960, 990, 1000, 1026 |

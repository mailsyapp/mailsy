# Mailsy — 45 s launch film beats

## Story

1. **Who:** you, clearing a Monday-morning Gmail inbox before a launch.
2. **Want and cost:** you want the launch mail handled and the inbox to mean something; today it is one long pile of rows under stray browser chrome, and every action costs a tab and a mouse trip.
3. **Turn (0:04–0:10, f240–600):** Mailsy wipes its dark sidebar in and sorts the pile into Open / Waiting / Snoozed / Settled; `e` settles "Deploy window" and `s` `2` snoozes it to Fri 8:00 AM while both counts move.
4. **Steps (0:10–0:28):** the same inbox is driven entirely from the keyboard — focus, open, reply, send, undo, trash, restore, mark unread, shortcut sheet — then a new reply is composed for Ada with autocomplete, an attachment, a self-saving draft and an undoable send; 0:28–0:40 proves why it is fast (`listCache.ts` serves folder flips from a 60 s cache at 0 requests, `resilience.ts` holds a flat 200 units/sec Gmail rate, and `threadCache.ts` collapses duplicate `threads.get` calls within 5 s into one 20-unit request) and where it lives (a real desktop window on macOS, Windows and Linux, keychain lock, AGPL-3.0).
5. **Payoff (0:40–0:45):** the window returns as the hero under the claim "Fast, beautiful, keyboard-first email.", and the lockup grows out of it: Mailsy icon, wordmark, download line. The opening pile returns sorted and owned.

**One-sentence test:** You start with a full, unsorted Gmail inbox, until Mailsy's dark sidebar wipes in and sorts every row into Open, Waiting, Snoozed and Settled, then you run the whole inbox from the keyboard — settle, snooze, open, reply, send, undo, trash, restore, compose — with Gmail asked once, so the same inbox becomes a calm native desktop app you own.

## Concept

Concept: one artefact, many verbs, because the film runs on one inbox and one "Deploy window" thread — settled, snoozed, opened, answered, sent, undone, trashed, restored, marked unread — before the same window becomes the desktop app and the lockup; rejected: before and after, one unbroken camera.

## Devices

- **signature:** the dark sidebar plane. It wipes in from the left at f72, holds the left edge of every inbox frame, becomes the desktop window's dark body in Native (f2004), and the window grows into the lockup (f2550). Each return is a different move: wipe, hold, window body, lockup.
- **opening:** hero and the cost — full inbox already moving at frame 0; stray browser chrome slides out (f24); dark sidebar wipes in (f72); rows regroup under Open / Waiting / Snoozed / Settled while counts tick (f120); poster hold f150–240.
- **text arrivals:** masked rise (`Words arrive="rise"`) for the cold-open, states and compose lines; slide for the keyboard and native lines (including the keychain caption and license); cut for the graphics line and the close claim/lockup; the claim lands on a cut inside a push (scale 1.06→1). Every line is one centred Inter line on the ground (50–78 px, weight 450–550), never on a plate.
- **type treatment:** sentence case, Inter 450–600, 7:1 ink `#1a1a1a` on `#f2f3ef`; accent `#1a73e8` only for links, focus rings and the selected autocomplete row. Keycaps are real UI chips that travel to the control the key causes; no HUD strip.
- **joins:** carry the row (ColdOpen → States, f240); carry the list and sidebar plane (States → Keyboard, f600); the shortcut sheet's Compose row opens the composer (cause and effect, `WindowOpen`, f1260); the sent composer card becomes the first folder tile (match on shape / `MorphBox`, f1680); the collapsed Gmail call card becomes the desktop window (`GrowIris` / `MorphBox`, f1980); the window is carried into the claim (f2400, hard cut on the beat with the window in the same place); the window grows into the lockup (f2550, cause and effect, carry the subject).
- **spectacle:** the shortcut sheet (`?`) unfolding over the whole app, f1158–1260 (1.7 s), `panels`: every shortcut group on one screen, camera pulls back to the full app, smallest label ≥ 28 px.
- **output-big:** "Draft saved" in Compose, f1506–1584: the two words cut in large in the composer's clean space and settle into the badge on the field.
- **scale jump:** full inbox → macro on the "Deploy window" row at f282–354 (the row at ~4x while it arcs Open → Settled).
- **integrations:** none; the film shows Mailsy's own surfaces. Gmail is the inbox source, never a host mock.
- **ending:** claim over the window, f2400–2550 (2.5 s); lockup grows out of the window — icon f2562, wordmark f2578, download line f2600 — f2550–2700 exactly 2.5 s; music only, no sound effect on the ending.
- **strong moves (one every 3–4 s, 12+):** f72 sidebar wipe; f120 regroup + counts; f294 row arc Open → Settled; f372 numbered snooze picker; f718 row opens into thread (`RowExpand`); f786 typed reply + caret push; f936 send + Undo countdown; f1002 `z` pull-back; f1158 shortcut sheet spectacle; f1302 autocomplete (`PickList` adapted); f1476 attachment + f1506 "Draft saved" (`ActionMorph` adapted); f1704 folder tiles flip; f1800 flat 200 units/sec gauge; f1884 three duplicate calls collapse; f2004 desktop window; f2202 keychain lock; f2550 lockup growth.
- **library picks:** `RowExpand` (f718), `CollapsePill` (f294 / f462, the chosen row lands at its next place), `WindowOpen` (f1260, composer from Compose), `PickList` (f1302, autocomplete), `ActionMorph` (f1506, Draft saved), `SendLaunch` (f1584 / f1680, send lifts away), `MorphBox` (f1680, f1980), `GrowIris` (f1980 / f2550), `StatCount` is **not** used (glass cards are outside this world), `Pointer` is **not** used (keyboard-first). Act threads pick and adapt with `node scripts/frames.mjs library`.

## World tokens

Source: `src/renderer/src/assets/main.css` + dark monochrome sidebar restyle (commit 938d980). Full tokens and kit themes (`UI`, `SIDE`) in `src/films/main/world.ts`; summary at the top of `src/films/main/Film.tsx`.

- ground `#f2f3ef` · paper `#ffffff` · ink `#1a1a1a` · ink-soft `#444746` · muted `#5f6368` · faint `#9aa0a6` · line `#e4e6e0` · fill `#f8f9fa` / `#f1f3f4`
- dark sidebar: bg `#0d0d0d` · surface `#141414` · ink `#ededed` · soft `#c4c4c4` · muted `#8f8f8f` · line `rgba(255,255,255,.10)` / `.06` / `.18` · hover `.04` · active `.08`
- accent `#1a73e8` · accent-soft `#e8f0fe` · accent-line `#d2e3fc` · accent-wash `#edf4ff` · accent-deep `#173b74` · send `#236348` · warn `#955a19` on `#fbf3e8` (line `#e7d3bb`) · danger `#c5221f` · error `#b00020` · tooltip `#29332c`
- type: Inter (`fonts.inter`), weights 450 / 520 / 600; lines 50–78 px, poster line 60 px
- radius: row 6 · field 8 · panel 9 · tile 12 · reader card 22 · pill 999
- light: from above, soft layered top-lit shadows (`softShadow(level, '#f2f3ef')`)
- texture: flat clean ground, hairline rules only, no grain
- icon: `public/mailsy/icon.png` (from `build/icon.png`)
- cast: Ada Lovelace, Alan Turing, Grace Hopper, Morgan Vale, Ivy Everett — all `@example.com`

## Poster frame

**Frame 180 (3.0 s), `T.poster.at`** — the settled cold-open inbox, built for real in `src/films/main/Poster.tsx` and registered as composition `poster` (90 f = 1.5 s). Dark monochrome sidebar with Open 12 / Waiting 3 / Snoozed 2 / Settled 8 and the demo cast; white reader card on "Deploy window" (Alan Turing) with inline link and Reply focus ring in `#1a73e8`; line "Your inbox, sorted by what it means." on the ground above the window. Held f150–240 (1.5 s) in the cold open; live idle (slow push + drift).

## Timeline (60 fps, global frames; single source `T` in `src/films/main/timeline.ts`)

| Frames | Time | Act file | Composition | What the viewer sees | What moves | Join to next | Line / sound |
|---|---|---|---|---|---|---|---|
| 0–24 | 0:00–0:00.4 | ColdOpen | `full-ui` | Full inbox already moving at frame 0, rows loose under stray browser chrome | rows drift/scan, camera slow push | chrome slides out | — |
| 24–72 | 0:00.4–0:01.2 | ColdOpen | `stack` | Stray chrome slides out; the unsorted rows read as one pile | chrome exits accelerating, rows stack/tilt | dark sidebar wipes in | line builds from f36 |
| 72–120 | 0:01.2–0:02 | ColdOpen | `macro` | Dark sidebar plane wipes in from the left; search, compose and the first rows settle under it | sidebar wipe (signature), rows slide right | rows regroup | line completes ~f72 |
| 120–150 | 0:02–0:02.5 | ColdOpen | `quantity` | Rows regroup under Open / Waiting / Snoozed / Settled; all four counts tick | rows reflow, counts roll in whole digits | into poster hold | line "Your inbox, sorted by what it means." |
| 150–240 | 0:02.5–0:04 | ColdOpen | `full-ui` | Poster hold: sorted inbox + reading pane; **poster frame 180** | live idle only (push, drift, dot breath) | carry "Deploy window" row into States | music bed carries |
| 240–282 | 0:04–0:04.7 | States | `macro` | "Deploy window" row selected in Open (12 / 3 / 2 / 8); line arrives; `e` keycap travels to the row | keycap travel, row lift, counts breathe | key lands on row | line "Open. Waiting. Snoozed. Settled." (f252) |
| 282–354 | 0:04.7–0:05.9 | States | `full-ui` | `e` settles it: row arcs Open → Settled, Open 12→11 and Settled 8→9, row lands in Settled | row arc (macro→full), both counts move, land tail | row is selected in Settled | quiet key tick, row land |
| 354–414 | 0:05.9–0:06.9 | States | `split` | `s` opens the numbered snooze picker (1–4); `2` picks Fri 8:00 AM | picker unfolds, keycap `s`/`2` travel, selection highlight | picker closes into row | line held; soft tick |
| 414–462 | 0:06.9–0:07.7 | States | `full-ui` | Row lands in Snoozed with "Fri 8:00 AM"; Settled 9→8, Snoozed 2→3 | row lands, counts move, timestamp arrives | macro on Snoozed row | soft land |
| 462–600 | 0:07.7–0:10 | States | `macro` | Snoozed row "Fri 8:00 AM" held, line read, idle | slow push, row breath | carry list into Keyboard | line held to read; breath gap |
| 600–642 | 0:10–0:10.7 | Keyboard | `full-ui` | Inbox with next Open thread (Launch checklist / Ada) focused; line arrives | focus ring, list idle | j moves focus | line "Every action is a key." (f612) |
| 642–718 | 0:10.7–0:12 | Keyboard | `macro` | `j j k` move focus across Open rows | focus ring travels row to row, keycaps ride with it | Enter opens | three dry key ticks (f642/664/686) |
| 718–762 | 0:12–0:12.7 | Keyboard | `full-ui` | Enter opens the thread; row expands into the reading pane (`RowExpand`) | row→reader morph, avatar/subject travel | r puts cursor in body | Enter tick, panel swell |
| 762–786 | 0:12.7–0:13.1 | Keyboard | `macro` | `r` drops the caret into the reply body | keycap r travels to body, caret blinks | typing starts | r tick |
| 786–936 | 0:13.1–0:15.6 | Keyboard | `full-ui` | Short reply typed at ~15 cps ("Thursday works. Locking it in."); camera pushes in | believable typing to the end, caret moves, camera push | ⌘↵ sends | no typing burst; light key ticks on some keys |
| 936–1002 | 0:15.6–0:16.7 | Keyboard | `macro` | `⌘↵` sends; message lands in thread; Undo toast counts down 5→0 | send press, message flight, countdown in whole digits | z pulls it back | **no chime on send**; dry press + soft land |
| 1002–1050 | 0:16.7–0:17.5 | Keyboard | `split` | `z` pulls the send back (Undo): reply returns to the composer; `#` trashes it | undo arc, toast collapses, trash slide | row leaves Open | z tick, slide |
| 1050–1086 | 0:17.5–0:18.1 | Keyboard | `full-ui` | `#` trashes the thread; the row leaves the list | row slides out, Open count moves | v restores | soft swipe/thud (no whoosh) |
| 1086–1122 | 0:18.1–0:18.7 | Keyboard | `macro` | `v` restores the row to Open | row returns along an arc, count moves | Shift+U | v tick, row land |
| 1122–1158 | 0:18.7–0:19.3 | Keyboard | `full-ui` | `Shift+U` marks the row unread (bold subject, unread dot) | dot appears, weight shifts, row lifts | ? opens sheet | Shift+U tick |
| 1158–1260 | 0:19.3–0:21 | Keyboard | `panels` + `spectacle` | `?` opens the shortcut sheet over the app: the whole app on one screen; camera pulls back | sheet unfolds, groups land, camera pull-back | Compose row in sheet opens composer | line "The whole app on one screen." (f972); breath before cut |
| 1260–1302 | 0:21–0:21.7 | Compose | `full-ui` | Composer opens from the Compose row; To field focused; line arrives | `WindowOpen` from row, field focus ring | typing "ada" | line "Drafts save themselves. Undo catches a send." (f1272) |
| 1302–1356 | 0:21.7–0:22.6 | Compose | `macro` | Typing "ada" opens autocomplete: Ada Lovelace `ada@example.com` selected | believable 3-char typing, suggestion list unfolds, highlight | accept | three key ticks, soft pop |
| 1356–1386 | 0:22.6–0:23.1 | Compose | `full-ui` | Accept autocomplete: Ada Lovelace chip sits in To | chip lands, field reflows, focus moves to subject | subject typing | accept tick |
| 1386–1476 | 0:23.1–0:24.6 | Compose | `macro` | Subject typed; attachment chip arrives (`rollback-plan.pdf`, f1476) | believable typing, paperclip chip lands | Draft saved badge | light key ticks, chip pop |
| 1476–1506 | 0:24.6–0:25.1 | Compose | `full-ui` | Attachment chip + filled fields; "Draft saved" begins | chip settles, badge grows in | output-big badge | soft badge pop |
| 1506–1584 | 0:25.1–0:26.4 | Compose | `output-big` | "Draft saved" cut big in the composer's clean space and settles into its badge; body text present | big type settles into badge, caret idles | ⌘↵ sends | line held; no chime on send |
| 1584–1680 | 0:26.4–0:28 | Compose | `full-ui` | `⌘↵` sends; Undo toast catches it; focus ring returns to the list (f1614) | composer leaves (`SendLaunch`), toast counts, focus ring lands on list | composer card → first folder tile | dry press, soft land |
| 1680–1758 | 0:28–0:29.3 | Graphics | `panels` | Folder tiles flip in sequence (Inbox, Sent, Labels, All Mail), each tagged "0 requests" and "60 s cache" (`listCache.ts`); line arrives | tiles flip, tags pop, camera glide | tags gather | line "Folders flip instantly. Gmail is asked once." (f1692) |
| 1758–1800 | 0:29.3–0:30 | Graphics | `quantity` | All flipped tiles read "0 requests" together; one camera pull-back | tags stack, pull-back | gauge | soft tag ticks |
| 1800–1884 | 0:30–0:31.4 | Graphics | `macro` | 200 units/sec gauge (`resilience.ts` shared token bucket) holds flat; readout 200 units/sec | flat trace draws, value rolls in whole digits and holds flat, no overshoot | three calls arrive | flat tone, no rise |
| 1884–1980 | 0:31.4–0:33 | Graphics | `stack` | Three duplicate `threads.get` calls (20 units each) collapse into one card (`threadCache.ts`, 5 s dedupe, 1 request) | three cards stack, two collapse into the middle, one card lands | card becomes desktop window | three soft ticks, one land |
| 1980–2088 | 0:33–0:34.8 | Native | `object` | Mailsy window sits on a designed desktop (ground returns); line arrives | window settles on surface, soft shadow, slow drift | platform marks arrive | line "A real desktop app. Open source. Yours." (f1992) |
| 2088–2202 | 0:34.8–0:36.7 | Native | `panels` | macOS / Windows / Linux marks land round the window | three real marks arrive in turn, window holds | keychain lock | soft mark lands |
| 2202–2298 | 0:36.7–0:38.3 | Native | `macro` | Keychain lock closes on the refresh token ("encrypted with your OS keychain") | lock shackle closes, token seats, soft accent light | license | lock click (dry) |
| 2298–2400 | 0:38.3–0:40 | Native | `object` | AGPL-3.0 license line with the window; idle | license line draws/settles, window breathes | claim over window | line held; breath gap |
| 2400–2550 | 0:40–0:42.5 | Close | `statement` | Claim over the window: "Fast, beautiful, keyboard-first email." | line arrives on the beat, window keeps moving | lockup grows out of window | music lifts; no effect on claim |
| 2550–2700 | 0:42.5–0:45 | Close | `object` | Lockup grows out of the window: icon (f2562), wordmark "Mailsy" (f2578), download line "Download for macOS, Windows, and Linux." (f2600) | window→lockup morph, icon settles, wordmark, download line | end | **music only**, silent last half-second |

## Join test

| Frame | Last subject of A | First subject of B | What is carried | Class | On a beat? |
|---|---|---|---|---|---|
| 72 | Loose inbox rows | Dark sidebar plane | The inbox under the wiping sidebar | Carry the subject / wipe | no |
| 120 | Rows under dark sidebar | Four triage sections | Rows + counts | Cause and effect | no |
| 240 | "Deploy window" row in Open (poster) | Same row, closer (macro) | The row and dark sidebar (≥ 1/6 frame) | Carry the subject | no |
| 600 | Snoozed row "Fri 8:00 AM" | Focused Open list | The inbox list + sidebar plane | Carry the subject | no |
| 1260 | Shortcut sheet, Compose row | Composer opened from it | Compose row → composer | Cause and effect (`WindowOpen`) | no |
| 1680 | Sent composer card | First folder tile | Composer card → tile | Match on shape (`MorphBox`) | no |
| 1980 | One collapsed Gmail call card | Desktop window | The card → window | Cause and effect (`GrowIris` / `MorphBox`) | no |
| 2400 | Mailsy window on desktop | Same window under claim line | The window (≥ 1/6 frame) | Carry the subject / word still being read | yes (claim cut on beat) |
| 2550 | Window under claim | Lockup icon + wordmark | The window → icon | Carry the subject / cause and effect | yes (lockup on beat) |

Every change of ground (none planned; one world `#f2f3ef` + product surfaces) has no story reason to change; if an act needs a ground change, write it here first.

## Seams, files and T (for act, sound and render threads)

- **Timeline:** `src/films/main/timeline.ts` exports `T` (global frames at 60 fps), `JOINS`, `FPS`, `WIDTH`, `HEIGHT`. `T.end = 2700`, `T.lockup = 2550`, `T.poster = { at: 180, from: 150, to: 240 }`. Never hard-code a frame in an act or cue: add to `T` and import it.
- **World:** `src/films/main/world.ts` exports `WORLD`, `UI` (light theme), `SIDE` (dark theme). Copy the icon from `public/mailsy/icon.png` with `staticFile('mailsy/icon.png')`.
- **Acts:** `src/films/main/acts/<Act>.tsx`; each exports the component and its duration. Component signature is `({ from = T.<act>.from })` and uses `const f = useCurrentFrame() + from`, so it works both standalone (local frame 0 = global `from`) and inside `<Sequence from={act.from}>` in `Film.tsx`. Each act renders its own `<Ground color={WORLD.ground}>` (and any ground it needs) so it can be reviewed alone. Placeholders are in `_placeholder.tsx`; replace them.
- **Compositions (fps 60, 1920×1080) in `src/films.ts`:**

| id | file | global frames | local frames | line(s) |
|---|---|---|---|---|
| `main` | `Film.tsx` | 0–2700 | 0–2699 | full film |
| `poster` | `Poster.tsx` | poster hold 150–240 | 0–89 | "Your inbox, sorted by what it means." |
| `coldOpen` | `acts/ColdOpen.tsx` | 0–240 | 0–239 | (poster placeholder now) |
| `states` | `acts/States.tsx` | 240–600 | 0–359 | "Open. Waiting. Snoozed. Settled." |
| `keyboard` | `acts/Keyboard.tsx` | 600–1260 | 0–659 | "Every action is a key." / "The whole app on one screen." |
| `compose` | `acts/Compose.tsx` | 1260–1680 | 0–419 | "Drafts save themselves. Undo catches a send." |
| `graphics` | `acts/Graphics.tsx` | 1680–1980 | 0–299 | "Folders flip instantly. Gmail is asked once." |
| `native` | `acts/Native.tsx` | 1980–2400 | 0–419 | "A real desktop app. Open source. Yours." |
| `close` | `acts/Close.tsx` | 2400–2700 | 0–299 | "Fast, beautiful, keyboard-first email." / "Mailsy. Download for macOS, Windows, and Linux." |

- **Review an act alone:** `node scripts/frames.mjs sheet --film states` (local frames 0–359) or `node scripts/frames.mjs still --film states --frame 42 --full` (local 42 = global 282 = `T.states.settleKey`). The main film's poster frame is `node scripts/frames.mjs still --frame 180 --full`.
- **Joins:** `JOINS` in `timeline.ts` lists the seven seam moves (at act boundaries, `len` to be tuned by the owning threads). Add internal joins there; `node scripts/frames.mjs joins` reads `JOINS`.
- **Sound:** `src/films/main/sound.ts` exports `CUES: Cue[] = []`; `Film.tsx` renders `<Cues cues={CUES} />` and has the `<Music />` seam comment. Sound thread fills `CUES` from `T`, fetches with `scripts/sfx.mjs`, picks a licensed bed and adds `<Music>` in `Film.tsx`; the bed must last to frame 2700. No chime on send, no whoosh, no typing bursts, no effect on the ending, silent last half-second.
- **Cinetic hard rules for every act:** no linear motion; nothing fully still (idle on every hold); 60 fps; exponential curves; keycap travels with the action it causes (never a HUD strip); no generated images; UI rebuilt in code from kit components + Mailsy tokens, never a screen recording; no sound effect on the ending; lockup 2550–2700 only; keep the frame 8 % safe margin for lines.

## Motion pass (act + render threads)

| frame | move | what is not smooth | the change | re-checked on |
|---|---|---|---|---|
| 150 | ColdOpen → poster hold | 79.7 % one-frame pop: the shared 1082×806 ColdOpen window switched to Poster's 1612×806 layout | rebuilt Poster from the same shared 900×670 UI and geometry as ColdOpen's settled state | out/final-strip-150.jpg |
| 2032–2160 | Native window hold + platform marks | 3.0 s near-still run at 33.5–36.0 s; marks appeared on one frame | slow whole-scene camera drift (28 px out and back by `T.native.to`) and staggered platform row/mark entrances | out/final-strip-33.jpg |
| 2272–2550 | Native license → Close claim hold | 3.5 s near-still run at 38.5–42.0 s | base window idle from `T.native.window` plus a layered slow push (~1.6 %/s) from the window's return at 2272, shared across the 2400 cut | out/final-strip-38.jpg |
| 462–600 | States Snoozed-row macro hold | full-res check crowded (28 % vs 27 % gate); first pull-back clipped the reader card's right edge | pulled `CAM_MACRO1` to `s: 2.0, x: 160, y: 300` so the card fits and detail drops below 35 % | out/final-strip-8.jpg |

## Polish passes (act + render threads)

| frame | what is wrong | the fix | re-checked on |
|---|---|---|---|
| 150 | one-frame pop at the ColdOpen → Poster handoff | Poster rebuilt from the shared 900×670 UI and geometry | out/final-strip-150.jpg |
| 2032–2160 | 3.0 s sparse stretch through the Native window hold/platform marks; marks popped on one frame | camera drift + staggered mark/row entrances | out/final-strip-33.jpg |
| 2272–2550 | 3.5 s sparse stretch across the Native license and Close claim holds | layered window push from 2272, continuous across 2400 | out/final-strip-38.jpg |
| 462–600 | full-res crowd gate over 27 %; reader card edge clipped in first framing | `CAM_MACRO1` pulled to s 2.0, x 160, y 300 | out/final-strip-8.jpg |
| 1980 | Graphics → Native join ended at 20 f before the window settled (~2032) | raised `JOINS` graphics.to length 20 → 52 | out/joins-final/main-final-join-1980.png |

# Triage sidebar

Inbox groups mail into Open, Waiting, Snoozed, and Settled. Only Open starts expanded; Waiting, Snoozed, and Settled start collapsed with their counts still in the header, and expanding a section reveals its rows. Expansion is per-section presentation state that resets to the Open-only default on app start and is never persisted. Settled reports the full thread count for its listing instead of the loaded page, so the header never ends in `+`.

Triage is keyboard-first. `j` and `k` move the selection down and up through the visible rows in sidebar order, skipping collapsed sections, and open the selected conversation. `Enter` or `o` opens the selected conversation. `e` settles it. `s` or `b` opens the snooze picker, where `1` through `n` apply the numbered preset shown on screen and Escape cancels. `z` undoes the last settle or snooze with the reverse write: an INBOX add for a settled Inbox thread, the unsnooze pair for a snoozed thread, or a local Waiting restore for a sent-only settle. Message actions follow the reader toolbar: `r` replies, `a` replies all, `f` forwards, and `c` opens a fresh compose. On an open draft, `r` focuses the draft editor instead of replying. `Shift+U` marks the selected read conversation unread, and `#` moves the selected conversation to Trash after the same confirm a draft delete uses. `#` is outside `z` because no trash reverse path exists. `v` restores the selected Trash thread to Inbox, and `?` opens the shortcuts help. The shortcuts never fire while a text field, composer, search box, an open folder menu, reader popover, or snooze dialog has focus. Wheel and scroll input over the list and the reader stays native. The folder drawer paints above the sticky group headers, so Waiting and Settled never show through it.

## Sub-features

- `section-defaults` starts with Open expanded and Waiting, Snoozed, and Settled collapsed with their counts, no rows, and Settled last. The Folders panel's sticky Triage group lists Waiting, Snoozed, and Settled with counts; choosing one selects Inbox and expands that section.
- `keyboard-nav` moves the selection with `j`/`k` across every expanded section, including Open, opens the selection with `Enter`/`o`, and writes nothing while navigating.
- `keyboard-actions` settles with `e`, opens the numbered snooze picker with `s` or `b`, applies presets with `1`..`n`, and cancels with Escape.
- `keyboard-undo` restores the last settle or snooze with `z`, including the INBOX reverse write, the unsnooze pair, and the local Waiting restore for a sent-only settle.
- `message-actions` opens reply, reply-all, and forward through the reader toolbar with `r`/`a`/`f`, opens a fresh compose with `c`, focuses an open draft with `r`, marks unread with `Shift+U`, and trashes with `#` outside `z`.
- `restore-and-help` restores a selected Trash thread with `v`; `?` opens a shortcuts dialog that documents the restore key and Cmd/Ctrl+Enter send.
- `keyboard-guards` keeps every triage and message key out of the search box, composer, folder menu, reader popover, and snooze dialog.
- `native-scroll` keeps list and reader wheel input on native scrolling, including a wide email table.
- `counts-and-paging` reports the full Settled count without a truncation marker and pages the Settled rows with `Load more settled`.
- `sync-and-errors` applies a sync delta without refetching the groups, reopens a replied-to Settled conversation, and rolls back a rejected settle or snooze.

## How to get to it (user POV)

- Open the Inbox. Open is expanded; expand Waiting, Snoozed, or Settled from its header to reveal rows and include them in keyboard navigation.
- Press `j`/`k` to move the selection and read the next or previous conversation. Press `Enter` or `o` to reopen the selected one.
- Press `e` to settle the selected conversation, or `s`/`b` to choose a snooze preset. Number keys apply the displayed preset; Escape cancels.
- Press `z` to undo the last settle or snooze.
- Press `r` to reply, `a` to reply all, `f` to forward, or `c` to compose. On a draft, `r` focuses its editor. `Shift+U` marks the selected thread unread, and `#` moves it to Trash.
- In Trash, press `v` to restore the selected thread to Inbox. Press `?` to open the shortcuts help.
- Click into the search box or a composer and press the same keys: they type normally and never triage mail.

## Driving it with drive.mjs

Preconditions:

- Scaffold server healthy for this run.
- The `triage-sidebar` journey loads the historical fixture with `?triage-history`; the fixed clock is 2026-12-17 12:00.
- `scripts/doctor.sh` exits 0.

- **Defaults.** Run `node scripts/drive.mjs --feature triage-sidebar --run-id "$RUN_ID" --port "$VERIFY_MAILSY_PORT"`. The journey asserts Open expanded, Waiting/Snoozed/Settled collapsed with positive counts and no rows, and Settled last. It also checks that initial load and a background sync delta leave focus on the document, that `?` opens the shortcuts help listing restore, and that closing the help restores the prior focus.
- **Navigation.** It delivers two read Open rows, presses `k`/`k`/`j`, and checks the selected subject and reader heading each time. `Enter` and `o` keep the selected conversation open, and navigation records no modifications. Collapsing Open and pressing `j` starts at the first expanded non-empty section instead of a hidden Open row.
- **Settle and undo.** `e` moves the selected Open row to Settled with an INBOX removal and `settle: true`; `z` adds INBOX back and selects the restored row. A sent-only Waiting row settles with no Gmail write and `z` restores it to Waiting locally.
- **Snooze and undo.** `s` opens the dialog with presets numbered 1, 2, 3 in time order; Escape cancels with no write; `2` schedules the displayed second time and moves the row to Snoozed; `z` clears the schedule and records the reverse label pair. `b` is tested as the alias.
- **Message actions.** `r`, `a`, and `f` open the reader toolbar's reply, reply-all, and forward composers with the expected recipients and subjects; `c` opens New email; `Shift+U` adds UNREAD once; `#` trashes with TRASH/INBOX labels and `z` leaves it trashed; `r` on a draft focuses the editor, and a dismissed `#` draft confirm keeps the draft.
- **Guards and native scroll.** The journey types `j`, `e`, `s`, `r`, `a`, `f`, `c`, `#`, and `Shift+U` into the search box and the composer and asserts none navigate, triage, compose, or open the picker. It also wheels the list and a wide email table and asserts native scrolling with no triage write.
- **Counts, paging, sync, and errors.** It delivers 35 archived threads, checks the full Settled count without `+`, loads the next Settled page, verifies a sync delta updates rows without list calls and reopens a replied-to Settled conversation, and checks rejected settle/snooze writes leave the row in Open.
- **Proof.** The driver writes `artifacts/<run-id>/keyboard-*.aria.txt`, `keyboard-*.png`, and the `triage-sidebar.log` transcript.

## Gotchas

- The Open row order is the live `threads` order: a delta prepends new rows, and undoing a settle or snooze prepends the restored row again. Assert against the rendered Open subjects, not a fixed index.
- A collapsed section renders no rows, so its `listitem` count is zero even though its header count is positive. Expand before asserting its rows.
- A sent-only Waiting settle has no Gmail reverse write. `z` restores it in the in-memory Waiting group; a later refetch can classify it back to Settled because the persisted triage move remains.
- The snooze picker's header Cancel button has no `aria-keyshortcuts`; select `button[aria-keyshortcuts]` when asserting the numbered presets.
- The composer's close control reads `Cancel` until a send starts; it reads `Close` only after `Message sent.`.

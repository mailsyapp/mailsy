# Bulk actions

Bulk actions let the reader act on several conversations at once, Gmail-style: every mail-list row outside Drafts carries a checkbox, the `Bulk actions` toolbar above the list has a select-all checkbox, and once anything is selected it shows the selected count, `clear selection`, and the verbs that apply to the folder and the selected rows. Each verb is one thread-kind `modifyLabels` write per selected thread, the same label change the row and detail actions make.

## Sub-features

- `bulk-select` checks rows without opening them, shows `N selected`, and shift-click extends a range from the last toggled row.
- `bulk-select-all` selects every visible row, deselects them all when all are selected, reads indeterminate on a partial selection, and `clear selection` empties it.
- `bulk-star-read` stars/unstars and marks read/unread; each verb shows only when at least one selected row needs it, and the selection survives.
- `bulk-labels` applies or removes a user label on every selected thread from the `labels` menu.
- `bulk-archive-delete-spam` archives (Inbox only), deletes (not in Trash/Spam/Snoozed), reports spam (Inbox, All Mail, Starred, label views) and marks not spam (Spam only); delete and report spam confirm first, and acted-on rows leave the list and the selection.
- `bulk-selection-lifecycle` keeps the selection across pushed sync, manual refresh, reset refetch and Load more (new rows arrive unselected); drops rows that leave the list; and clears on search commit/clear and on folder or label change.
- `bulk-partial-failure` leaves a thread whose write failed listed and selected, with the failure count and reason in the toolbar alert, while the rest of the batch applies.

## How to get to it (user POV)

- Tick a row's checkbox (accessible name `Select <subject>`) in any list except Drafts, or tick `Select all conversations` in the `Bulk actions` toolbar above the list, then choose a toolbar button.

## Driving it with drive.mjs

Preconditions:

- Scaffold server healthy for this run.
- Mock reports signed-in with the seed Inbox (`Launch checklist` = `thread-launch`, `Q3 budget draft` = `thread-budget`, the `Deploy window` thread = `thread-deploy`), the spam `You won a free cruise` (`thread-spam-1`), and the `Receipts` user label (`label-receipts`).
- `scripts/doctor.sh` exits 0.

- **Run.** `node scripts/drive.mjs --feature bulk-actions --run-id "$RUN_ID" --port "$VERIFY_MAILSY_PORT"`.
- **Select + verbs.** Two rows are checked (`2 selected`, detail pane still on its placeholder, select-all indeterminate); star, unstar, mark as unread, mark as read, `Apply Receipts` and `Remove Receipts` each record exactly two thread-kind writes with the expected label pair in `window.__mods`.
- **Lifecycle.** A pushed delta with new mail, a `Refresh mail` click and a pushed reset keep `2 selected`; a delta deleting `thread-budget` drops it to `1 selected` and the thread returning does not re-select it. Select-all, deselect-all and `clear selection` are read back from the count and the checkboxes. A committed `budget` search, `Clear search`, and an Inbox → Spam → Inbox round trip each start with nothing selected.
- **Folder verbs + confirmation.** Spam offers `not spam` only (no archive/delete/report spam) and writes `+INBOX −SPAM` with no dialog. In the Inbox a dismissed `Move 2 conversations to Trash?` writes nothing and keeps the selection; accepting it locks the toolbar and checkboxes (`Working…`) while the writes are held, then records two `+TRASH −INBOX` writes and removes the rows. `report spam` confirms with `Report 1 conversation as spam and move to Spam?`. `archive` asks nothing.
- **Partial failure.** With `window.__failModify('thread-launch', 'mock: rate limit')`, archiving two threads records only the `thread-deploy` write, removes that row, keeps `Launch checklist` checked (`1 selected`) and shows `Couldn’t archive 1 of 2 conversations: …` in the toolbar alert.
- **Open conversation + in-flight navigation.** With `Standup notes` open and read, a bulk `mark as unread` records one `+UNREAD` write and nothing after it; the row stays bold and the detail offers `mark as read`. A bulk delete held by `__setModifyDelay` while the reader switches to All Mail still removes the thread from All Mail once the write lands. Entering Trash while a delete is held lists the thread there once it lands.
- **Pagination.** With 40 delivered threads, select-all covers the first loaded page; `Load more` keeps that count, leaves the new rows unchecked and select-all indeterminate; a second select-all covers every loaded row.
- **Drafts.** The Drafts list has no checkboxes and no toolbar.
- **Proof.** `artifacts/<run-id>/bulk-actions-selected`, `bulk-actions-labels`, `bulk-actions-partial-failure` and `bulk-actions` (`.aria.txt` + `.png`), plus the transcript `bulk-actions.log`.

## Gotchas

- The selection is the set of selected rows that are currently visible. Typing in the search box filters the visible rows immediately, so rows the filter hides leave the selection before the search commits.
- Select-all means "every loaded row", not "every thread in the folder"; there is no select-all-matching-search across unloaded pages.
- Verbs depend on folder and on the selected rows: `mark as read` shows only when a selected row is unread, `star` only when one is unstarred, and so on. A journey step that expects a verb must first put the rows in the state that offers it.
- `delete` and `report spam` use `window.confirm`; a driver must register its `dialog` handler before clicking or the click hangs.
- The bulk `labels` menu offers explicit `apply`/`remove` per label instead of checkboxes, because list rows do not carry user-label membership.
- Writes go out four at a time, one `modifyLabels` per thread. `window.__mods` order within a batch is therefore not the row order; assert on the set of IDs.
- Mock knobs: `window.__failModify(id, message)` rejects writes for that ID (call with no message to clear), `window.__setModifyDelay(ms)` holds each write, and `window.__modAttempts` records every call that reached the boundary, including rejected ones. Rejected writes never appear in `window.__mods`.
- Nothing reaches Gmail here; real bulk writes against a live mailbox are manual-tier only.

# Feature: Bulk actions — edge cases

Adversarial interactions around the Gmail-style bulk toolbar: range selection
without an anchor and upward ranges, double-clicked verbs, failed batches, and
external sync deltas landing on selected rows. Builds on [bulk-actions](bulk-actions.md).

## Behaviors verified

- A shift-click with no prior anchor toggles only its own row instead of
  inventing a range.
- Shift-click upward (lower anchor, higher target) selects the inclusive range
  exactly like the downward direction.
- Double-clicking a verb writes exactly once per selected thread: the busy
  state locks the toolbar before the second click lands (the write is delayed
  with `__setModifyDelay` so the second click provably arrives mid-batch).
- A batch in which every write fails applies nothing, keeps every row listed
  and selected, and reports `2 of 2` in the alert.
- A batch with two of four writes failing applies the successes, reports
  `2 of 4`, and the failures stay selected for retry.
- A pushed sync delta carrying another client's label change for a selected
  thread keeps the selection and updates the row's state.
- While a bulk batch is in flight the row write controls lock, and an
  identical write clicked from the open detail pane coalesces into the
  in-flight request: exactly one boundary write reaches `__modAttempts`.
- The bulk labels menu closes on an outside click and when an apply/remove is
  chosen; the detail labels menu closes on an outside click.
- A click below the open bulk labels menu closes it and still reaches the
  control it lands on (the menus close on `click`, not `pointerdown`, so the
  collapsing menu cannot move the target before mouse release).
- Neither labels menu offers Mailsy's internal `Snoozed by Mailsy` label: only
  snooze writes it, because only snooze schedules the wake. The mock lists it
  among the user labels, as Gmail does.
- A cached search that lacked a conversation is refetched after an action makes
  it match again: a thread reported as spam outside the app, searched with
  `nimbus in:inbox` (no match, cached), then restored with bulk not spam, shows
  up when the same search is re-entered.
- Returning to a stale cached search keeps the open conversation (and any
  unsent reply) open: `launch` and `checklist` are searched, Launch checklist
  is opened from `checklist` and an unsent reply is typed, Receipts is toggled
  from the detail labels menu, and re-entering `launch` shows the cached rows
  and rechecks them in the background; the reply text is still there.

## Run it

```bash
NODE_OPTIONS=--experimental-strip-types .agents/skills/verify-mailsy/scripts/run-all.sh --features bulk-actions-edge
```

The fixture controls are documented in [bulk-actions](bulk-actions.md): writes
are delayed with `__setModifyDelay(ms)` and forced to fail with
`__failModify(id, message)`; `__pushSync` delivers a hand-built delta whose
rows carry `labelIds` the way the real main process reports them.

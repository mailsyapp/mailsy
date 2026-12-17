# Bulk actions at scale

Bulk actions over a whole mailbox: several pages of threads loaded with Load more, every loaded row selected, one bulk verb applied to all of them in a single batch. Writes go out four at a time through the bounded worker pool, one thread-kind `modifyLabels` per thread.

## Sub-features

- `bulk-select-all-pages` extends the selection page by page: after each Load more the new rows arrive unselected and the next select-all covers every loaded row.
- `bulk-scale-writes` applies mark as read and then archive to the full selection; exactly one correctly-shaped write per selected thread lands, the in-flight peak stays within the pool cap of four, and the view reflects the batch (no unread rows, then an empty list).

## How to get to it (user POV)

- Tick `Select all conversations`, click Load more, tick select-all again, repeat until the folder is fully loaded, then choose a toolbar verb.

## Driving it with drive.mjs

Preconditions: same as `bulk-actions` — scaffold healthy, signed-in seed mailbox, `scripts/doctor.sh` exits 0.

- **Run.** `node scripts/drive.mjs --feature bulk-actions-scale --run-id "$RUN_ID" --port "$VERIFY_MAILSY_PORT"`.
- The journey delivers 150 threads behind one pushed reset, then loads every page (30 rows a page) extending the selection each time, and runs both sweeps with `window.__setModifyDelay(25)` so the worker pool's parallelism is observable.
- **Assertions.** The selected count equals the loaded row count at every step; `window.__maxModifyInFlight()` peaks above one and at most four; `window.__mods` gains exactly the selection's size in `−UNREAD` writes, then the same in `−INBOX` writes; the list ends empty.
- **Proof.** `artifacts/<run-id>/bulk-actions-scale` (`.aria.txt` + `.png`) plus the transcript `bulk-actions-scale.log`.

## Gotchas

- `window.__resetMaxModifyInFlight()` must run after the selection is built: pagination fetches do not modify labels, but any earlier bulk write in the same page would inflate the peak.
- The batch resolves once at the end — rows update their read state and leave the list only after every write settles, so assertions poll rather than read once.
- Nothing reaches Gmail here; a several-hundred-thread sweep against a live mailbox is manual-tier only.

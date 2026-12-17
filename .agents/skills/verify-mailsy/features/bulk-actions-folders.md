# Bulk actions folder matrix

The `Bulk actions` toolbar offers the four folder-dependent verbs — archive, delete, report spam, not spam — by the same rules the detail pane uses, in every folder the reader can select rows in. This feature proves the matrix folder by folder, plus the effects that only make sense outside the Inbox: unstar in Starred, star in Trash, and removing a label inside its own label view.

## Sub-features

- `bulk-folder-matrix` reads the offered verbs with a row selected in each folder: Starred and All Mail offer delete + report spam without archive; Trash and Snoozed offer none of the four; a user-label view matches Starred; a category view (Promotions) offers delete but not report spam.
- `bulk-unstar-in-starred` empties the Starred view: bulk unstar writes `−STARRED` per row and the rows leave the list.
- `bulk-star-in-trash` writes `+STARRED` on a trashed thread and the row stays listed.
- `bulk-remove-label-in-label-view` drops the row from the label view when the view's own label is removed.

## How to get to it (user POV)

- Open any folder from the rail (label views through the rail's `Labels` expander), tick a row's checkbox, read the toolbar.

## Driving it with drive.mjs

Preconditions: same as `bulk-actions` — scaffold healthy, signed-in seed mailbox, `scripts/doctor.sh` exits 0.

- **Run.** `node scripts/drive.mjs --feature bulk-actions-folders --run-id "$RUN_ID" --port "$VERIFY_MAILSY_PORT"`.
- The journey first stages the destinations from the Inbox with bulk writes of its own (star `Deploy window` + `Standup notes`, delete `Q3 budget draft`, accepting the confirm dialog), then walks Starred, All Mail, Trash, Snoozed, the `Receipts` label view and Promotions.
- **Proof.** `artifacts/<run-id>/bulk-actions-folders` (`.aria.txt` + `.png`) plus the transcript `bulk-actions-folders.log`.

## Gotchas

- The verb set is a function of the folder only for archive/delete/report spam/not spam; star and read-state verbs depend on the selected rows instead, so the matrix assertions must select rows before reading the toolbar.
- The delete staging click needs a `dialog` handler registered first or it hangs.
- Nothing reaches Gmail here; folder rules against a live mailbox are manual-tier only.

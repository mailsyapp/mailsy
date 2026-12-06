# Open loops

Open loops is the commitments view: instead of mail sorted by time it lists what the user owes and what is owed to them, each with the quoted line that created it. It reads from the local loops database through its own read-only Gmail connection and never changes mail.

## Sub-features

- `open-loops` the journey: the rail entry, the two loop columns with evidence, deadline and low-confidence flag, `Why?` history, `Done`/`Wrong`/`Reopen` corrections, adding a missed loop, `Sync loops`, the decide queue with auto-filed review, the people rollup, the report against the 85% target, and disconnect/connect of the read-only Gmail grant.

## How to get to it (user POV)

- The rail's `Open loops` button (first entry under the sidebar toggle) replaces the mail list and detail pane with the `Open loops` region.
- Inside it, the `Loops`, `Decide`, `People` and `Report` tabs switch sections.
- Any rail folder returns to the inbox.

## Driving it with drive.mjs

Preconditions:

- Scaffold server healthy for this run.
- The seed holds four loops (L1 and L2 `I owe`, L2 low confidence and overdue; L3 `Owed to me`; L4 closed automatically), three suggestions (one auto-filed receipt) and two people, with the loops Gmail grant connected.
- `scripts/doctor.sh` exits 0.

- **List.** Run `node scripts/drive.mjs --feature open-loops --run-id "$RUN_ID" --port "$VERIFY_MAILSY_PORT"`. `I owe` shows L1 with its quote, counterparty and due date and L2 flagged `Low confidence 62%` and overdue; `Owed to me` shows only L3 (`open-loops-list`).
- **Explain and correct.** `Why?` on L1 lists its history; `Wrong` on L2 and `Done` on L1 remove them and record `window.__loopCorrections`; `Show closed` reveals L4 with its closing quote and `Reopen` reopens it.
- **Add and sync.** `Add a missed loop` stores a hand-written loop (`window.__loopAdds`); `Sync loops` reports the sync result (`window.__loopSyncs`).
- **Decide.** The `Decide` tab shows each suggestion with reason and evidence (`open-loops-decide`); accepting and overriding record `window.__loopDecisions`; `Review auto-filed mail` shows the receipt with its bucket and reason.
- **People and report.** `People` shows per-person counts and reply time and opens a person's loops (`open-loops-people`); `Report` shows precision 75.0% below the 85% target and 1 of 2 suggestions accepted (`open-loops-report`).
- **Read-only grant.** `Disconnect` shows `Connect Gmail (read-only)`; connecting calls the loops sign-in once, while the inbox sign-out, `window.__mods` and `window.__sent` stay untouched. `Inbox` returns to the mail list (`open-loops`).

## Gotchas

- The fixture stands in for the loops database and the model; extraction quality is covered by `loops/tests`, not by this journey.
- Real Google consent for the read-only grant and a real first sync are manual-tier only.
- Loop cards re-render after every correction, so the journey waits for a card to detach before reading counts.

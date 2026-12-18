# Triage sidebar

Inbox groups mail into Open, Waiting, Snoozed, and Settled. In a row, swipe right to settle or left to pick a snooze time. Short gestures cancel without a write.

Run `node scripts/drive.mjs --feature triage-sidebar --run-id "$RUN_ID" --port "$VERIFY_MAILSY_PORT"`. The journey checks empty, collapsed and sticky sections, both pointer and wheel gestures, a short cancellation, the snooze picker, keyboard-accessible unsnooze, and changes between Open and Waiting on outgoing and incoming replies. The five `v2-*` screenshots show the same mailbox counts: sidebar, collapsed Open, armed settle and snooze, and the open snooze picker.

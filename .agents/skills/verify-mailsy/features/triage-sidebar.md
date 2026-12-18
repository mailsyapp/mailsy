# Triage sidebar

Inbox groups mail into Open, Waiting, Snoozed, and Settled. Settled starts collapsed. In a row or the reader, swipe right to settle or left to pick a snooze time. The reader advances through the current group after a successful move; short gestures cancel without a write. With the conversation header or row focused, Shift+Right and Shift+Left run the same actions.

Run `node scripts/drive.mjs --feature triage-sidebar --run-id "$RUN_ID" --port "$VERIFY_MAILSY_PORT"`. The journey checks empty, collapsed and sticky sections, pointer and wheel gestures, preset times and number keys, keyboard focus after a move, and Open/Waiting transitions. It also holds reads and writes to check concurrent actions, archive and snooze errors, and collapse during a swipe. The five `v2-*` screenshots show the same mailbox counts: sidebar, collapsed Open, armed settle and snooze, and the open snooze picker.

The scaffold's historical fixture also checks startup selection, stable row width as Settled opens, toolbar tooltips and shortcuts, reader pointer/wheel/keyboard gestures (including horizontal scrolling inside a wide email), full-card movement in both directions, and progression to All caught up. The `v4-*` screenshots capture the card at rest and during these actions. The `read-thread` journey verifies the latest message is expanded and captures `v4-multi-message`.

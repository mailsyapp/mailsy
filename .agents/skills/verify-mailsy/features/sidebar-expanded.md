# Expanded folder menu

Open **Folders** in the sidebar footer to reveal the scrollable navigation panel, its **Labels** section, and the sticky **Triage** group at the bottom. Labels can be opened or deleted, and **New label** opens an inline form. The Triage group lists Waiting, Snoozed, and Settled with counts; each selects Inbox and expands that section. Escape closes the menu and returns focus to Folders. Selecting a folder, label, or triage destination closes the menu, and reopening it shows which folder or label is active.

Run `node scripts/drive.mjs --feature sidebar-expanded --run-id "$RUN_ID" --port "$VERIFY_MAILSY_PORT"`. The journey opens the menu from the keyboard, verifies it overlays the list without moving it, finds the seeded Receipts label, and checks Escape focus restoration and label selection. Evidence: `sidebar-expanded.aria.txt` and `sidebar-expanded.png`.

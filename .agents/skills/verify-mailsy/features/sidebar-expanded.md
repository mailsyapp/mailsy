# Expanded folder menu

Open **Folders** in the sidebar footer to reveal the scrollable navigation panel and its **Labels** section. Labels can be opened or deleted, and **New label** opens an inline form. Escape closes the menu and returns focus to Folders. Selecting a folder or label closes the menu, and reopening it shows which item is active.

Run `node scripts/drive.mjs --feature sidebar-expanded --run-id "$RUN_ID" --port "$VERIFY_MAILSY_PORT"`. The journey opens the menu from the keyboard, verifies it overlays the list without moving it, finds the seeded Receipts label, and checks Escape focus restoration and label selection. Evidence: `sidebar-expanded.aria.txt` and `sidebar-expanded.png`.

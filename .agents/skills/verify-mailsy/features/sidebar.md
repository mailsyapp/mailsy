# Folder menu

The sidebar footer keeps secondary navigation behind **Folders**, collapsed by default. Its named rows open Inbox, Starred, Snoozed, Important, Social, Promotions, Updates, Forums, Drafts, Sent, Spam, Trash, and All Mail. Selecting a destination closes the menu.

Run `node scripts/drive.mjs --feature sidebar --run-id "$RUN_ID" --port "$VERIFY_MAILSY_PORT"`. The journey checks that the menu starts hidden, each folder button is unique, and All Mail and Trash open their views before returning to Inbox.

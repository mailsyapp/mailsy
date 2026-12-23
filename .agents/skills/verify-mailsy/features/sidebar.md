# Folder menu

The sidebar footer keeps secondary navigation behind **Folders**, collapsed by default. Its named rows open Inbox, Starred, Snoozed, Important, Social, Promotions, Updates, Forums, Drafts, Sent, Spam, Trash, and All Mail. A sticky **Triage** group at the bottom of the panel groups Waiting, Snoozed, and Settled with their counts; each selects Inbox and expands that triage section. Selecting a destination closes the menu.

Run `node scripts/drive.mjs --feature sidebar --run-id "$RUN_ID" --port "$VERIFY_MAILSY_PORT"`. The journey checks that the menu starts hidden, each folder button is unique, and All Mail and Trash open their views before returning to Inbox. It also records `listFolder` calls: returning from Starred and a cached All Mail round trip within the 60-second cache window make no calls, while a delta delivered during the away period paints the cached Inbox immediately and refreshes the Open page and triage groups silently.

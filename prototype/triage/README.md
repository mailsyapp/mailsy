# Mailsy Triage: throwaway prototype

A direct-entry interaction prototype for a card-first mail triage loop. It uses synthetic mail and in-memory state only; it does not touch Gmail, OAuth, Electron IPC, or the production renderer.

Run it from the repository root:

```bash
npm run prototype:triage
```

The app is served at `http://localhost:5199` by default, or on `$PORT` when the environment sets one.

## State model

- **Active**: the latest message is from someone else. Includes new arrivals and read-but-unhandled conversations. Important threads first, low-priority category mail last.
- **Waiting for response**: the latest message is yours. Oldest first. Nothing auto-settles.
- **Snoozed**: an overlay with a wake time. A timed wake returns the thread to Active or Waiting. A new incoming message wakes it early.
- **Settled**: an explicit settle. It stays settled, searchable, until a new incoming message arrives. Your own mail from another device does not reopen it.

Reply from the card moves it to Waiting. Done settles it. New incoming mail moves it to Active. Snooze is always a timed choice; there is no untimed Later bucket and no manual Move to Waiting action.

After an action, the queue advances to the next card in the current group. The toast names the destination, and the sidebar counts and rows update. The demo clock, incoming replies, own-device mail, and new mail are in the **Demo** panel. On desktop it is a side panel. Below 1180px it becomes a bottom sheet: tint-only from 761 to 1179px so the card stays readable, and a full modal sheet with a blurred scrim at 760px and below. Card keys stay live while it is open, and `Esc` closes it. Undo lasts six seconds; `U` or `Cmd/Ctrl+Z` also works. `?` lists every key.

## Prototype limits

- Synthetic mail only. There is no Gmail, OAuth, or Electron IPC path.
- All state is in memory; reloading resets the demo.
- Snooze deadlines advance only with the demo clock, not wall time.
- Search is a local substring match across sender, subject, and message bodies.
- Only the latest incoming message is expanded by default; the rest sit behind the thread toggle.
- Drafts, attachments, recipients, and real send are out of scope.

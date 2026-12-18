# Contact autocomplete

Contact autocomplete turns the To, Cc, and Bcc recipient lines into Gmail-style comboboxes: typing part of a name or address shows ranked suggestions from Google contacts and previous correspondents, ArrowDown/ArrowUp plus Enter or a mouse click inserts the chosen contact at the current recipient segment, and manually typed addresses plus other recipients already on the line stay intact.

## Sub-features

- `ranked-suggestions` typing a partial name shows exact/address/name matches in ranked order, with saved contacts ahead of previous correspondents.
- `keyboard-selection` ArrowDown and Enter insert the highlighted suggestion without submitting the composer.
- `mouse-selection` clicking a suggestion inserts the same formatted contact.
- `multiple-recipients` selecting a suggestion replaces only the active comma-separated segment, preserves manually typed bare addresses, and leaves the line ready for another recipient.
- `all-fields-all-composers` To, Cc, and Bcc autocomplete in new compose, draft editing, reply, and forward.

## How to get to it (user POV)

- `Compose` in the toolbar, then type in To, reveal Cc or Bcc, and type there.
- Drafts folder → a draft row, then edit To, Cc, or Bcc.
- A conversation → `reply` or `forward`, then edit To, reveal Cc or Bcc, and type there.

## Driving it with drive.mjs

Preconditions:

- Scaffold server healthy for this run.
- Mock reports signed-in with the seeded `Draft: Q4 planning notes` draft and `Launch checklist` thread.
- Fixture contacts include Ada Lovelace and Cecil Carbon as contacts, plus Adam Correspondent, Ben Franklin, Nia Chambers, and Brook Correspondent as previous correspondents.
- `scripts/doctor.sh` exits 0.

Run `node scripts/drive.mjs --feature contact-autocomplete --run-id "$RUN_ID" --port "$VERIFY_MAILSY_PORT"`.

- **New compose.** Type `manual@example.com, gr` in To, choose Grace Hopper from the keyboard, type `ad`, assert Ada Lovelace ranks before Adam Correspondent, press Enter without a highlighted suggestion and assert it neither rewrites the line nor sends, capture `contact-autocomplete-dropdown`, then click Ada. The line keeps the bare manual address and carries three recipients. Typing Cecil Carbon's full address then produces no rewrite suggestion because the exact address is manual text. Reveal Cc and choose Cecil Carbon by keyboard; reveal Bcc and choose Nia Chambers by mouse.
- **Draft editing.** Open the seeded draft, append `, be` to its stored To line, click Ben Franklin, wait for the autosave boundary to record `team@example.com, Ben Franklin <ben@example.com>, `, close and reopen the draft, and assert the line survived.
- **Reply.** Open `Launch checklist`, choose `reply`, append Nia Chambers after the prefilled Ada Lovelace recipient, then reveal Cc and click Brook Correspondent.
- **Forward.** Choose `forward`, type `gr` in the empty To line, choose Grace Hopper from the keyboard, and capture `contact-autocomplete` with the formatted recipient present.
- **Proof.** The driver writes `contact-autocomplete-dropdown.aria.txt`/`.png`, `contact-autocomplete.aria.txt`/`.png`, and `contact-autocomplete.log`; the log includes the input values, ranking assertion, draft autosave assertion, and recorded contact queries.

## Gotchas

- The recipient inputs are comboboxes, not plain textboxes; use their labels (`To`, `Cc`, `Bcc`) or the combobox role.
- Pressing Enter without first highlighting a suggestion must still behave as the composers' no-submit rule; keyboard selection is ArrowDown/ArrowUp followed by Enter.
- Selecting a contact appends a trailing comma and space so the next recipient can be typed immediately. Assertions must include that separator.
- The search is debounced, so wait for the `contact suggestions` listbox rather than sleeping or reading the input immediately.
- A fully typed address that exactly matches a contact's address is treated as manually typed text and does not force the contact's display-name formatting.

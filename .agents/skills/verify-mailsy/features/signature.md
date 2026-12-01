# Signature

The signature is one stored text every composer can add to a message. The text persists across composes (renderer-local storage); whether a given message carries it is per-compose state that lives in the body itself — the block is ordinary rich content riding every send and autosave, so drafts, replies, and sends need no extra payload field. Scripted tier covers all three surfaces through the renderer.

## Sub-features

- `signature-toggle` adds or removes the marked signature block at the body's end; the button reads the body (pressed state), so hand-deleting the block is as legitimate as the remove click and the state follows either.
- `signature-edit` opens an inline editor for the stored text on the row: empty storage turns the first toggle into the editor (the text is born there), saving persists it, and saving while a block is present re-applies the new text in place of the old one.
- `signature-auto` inserts the stored signature into every fresh compose automatically; a draft or a reply — which already carry their own content — never receive an unasked block.
- `signature-restart-empty` treats an untouched auto-inserted signature as fresh-compose baseline: pressing Compose again starts over without parking a signature-only draft, including after undoing the insertion back to an empty composer.
- `signature-restart-edit` treats text typed inside the auto-inserted signature as a user edit: pressing Compose again starts over only after autosaving the modified signature draft.
- `signature-roundtrip` carries the block through the autosave and the Drafts-folder restore (the reopened editor re-derives the pressed state from the stored html), and the send records it in both body forms.

## How to get to it (user POV)

- `Compose` (new email) — the bar sits under the body field with the attachment row: `Signature` toggle and `Edit signature`.
- Drafts folder → a draft row — the same bar in the draft editor.
- A conversation → `reply` / `reply all` / `forward` — the same bar in the inline composer.

## Driving it with drive.mjs

Preconditions:

- Scaffold server healthy for this run; `scripts/doctor.sh` exits 0.
- Mock signed in with the standard seed; storage starts empty (each run is a fresh context), so the first compose proves the empty-storage path.

Run `node scripts/drive.mjs --feature signature --run-id "$RUN_ID" --port "$VERIFY_MAILSY_PORT"`:

- **Empty storage.** A fresh compose shows the toggle unpressed and an empty body; clicking `Signature` opens the inline editor instead of inserting emptiness.
- **Birth + persistence.** Save `Ada Lovelace\nAnalytical Engine Dept.`; the panel closes and `mailsy.signature` holds exactly that text.
- **Toggle + typing.** The toggle inserts the block (pressed, body shows it); typing at the body start keeps the block at the end.
- **Body boundary regression.** Click the body, press Ctrl+Home, type text, and toggle off: only the signature disappears. Capture `signature-removed` before restoring the signature for send.
- **Send proof.** The outbox record carries the signature in both forms — `body` (plain text) and `bodyHtml` with the `mailsy-signature` block.
- **Auto-insert.** A second fresh compose opens with the block already present, no toggle click. Pressing Compose again before any real edit still saves no signature-only draft, and the replacement auto-inserts the same baseline. Typing inside that baseline signature and pressing Compose again autosaves the modified signature draft before the blank replacement opens.
- **Untouched removal.** Toggle the auto-inserted signature off without typing: the editor HTML is empty and its placeholder returns. After 2500ms the draft-save count is unchanged (`signature-empty`). Toggle on again: HTML and signature offset match the first insertion (`signature-reinserted`). Normal typing at the insertion caret also survives toggling off.
- **Draft round trip.** The signed compose autosaves (`__draftSaves` grows); the Drafts row reopens with the block and its pressed state restored; toggling off clears this message only (storage keeps the text); the send carries no signature.
- **Reply surface.** The reply composer starts unpressed, the toggle appends after the quote, and the send keeps `gmail_quote_container` beside the `mailsy-signature` block.
- **Caret ownership.** Type directly after toggling the signature on, without moving the caret: reply and forward quotes remain unchanged, reply typing stays above its quote, and typing after a trailing pasted inline image stays after the image and before the signature. Capture `signature-reply-caret`, `signature-forward-caret`, and `signature-image-caret`.
- **Inline continuity.** Seed a bare top-level text node in the editor (fill can retain prior paragraph wrappers), then use the toggle and keyboard to continue the sentence without any intervening line break (`signature-bare-text`). Repeat with a seeded top-level bold inline element (`signature-inline-text`). Both normalize into one body DIV, with no intervening DIV/BR inside the sentence.
- **Meaningful whitespace parity.** In new compose, the reopened draft, reply, and forward, seed a bold label followed by a separate space text node; toggle on, type, and toggle off: the space remains before the continuation, which is not bold. Repeat with a BR followed by two spaces: typing preserves the line break and indentation. Both cases assert before and after removal, keep reply/forward quotes unchanged, and restore the original body and signature state for the remaining journey. Evidence: `signature-{compose,reopened-draft,reply,forward}-{label-space,br-indent}`.
- **Trailing line breaks.** Seed bare text, press Enter once and twice, toggle on, type, and toggle off: the continuation survives on the user-created new line (`signature-enter-1`, `signature-enter-2`). Repeat with inline elements ending in one BR and two BRs (the second is a line placeholder), preserving a single visible line break (`signature-inline-break-1`, `signature-inline-break-2`).
- **Mixed image runs.** Paste an image after bare body text, asserting the native empty trailing text node. Toggle on, type, and toggle off: the continuation survives in one body DIV (`signature-image-empty-tail`). Repeat with text typed after the image before toggling; the whole text/image/text sentence stays on one line (`signature-image-sentence`). Repeat with an image-containing inline span and trailing whitespace inside and outside the span, preserving all whitespace before the continuation (`signature-image-wrapped-whitespace`). The image-only trailing-caret case also survives removal.
- **Draft caret parity.** Reopen the saved draft, toggle off/on, and type directly: the continuation stays in the body before the signature (`signature-draft-caret`). Toggle off again before the unsigned send proof.
- **Proof.** `artifacts/<run-id>/signature-compose.aria.txt`/`.png` at the composed-with-signature moment and `signature.aria.txt`/`.png` after the reply send.

## Gotchas

- Every `Signature` name lookup needs `exact: true` — `Edit signature` and `Save signature` substring-match it otherwise.
- The pressed state is derived from the editor's DOM on every content report, not tracked by the toggle: a stale state self-corrects on the next report, and the mount report re-derives it on draft reopen.
- Storage is per-context: a drive run never sees a previous run's signature, which is what keeps the empty-storage step deterministic.
- Caret-navigation presses in `drive.mjs` go through the `KEYS` map, never a literal key name, because on darwin Playwright maps `Home`/`End`/`Shift+Home`/`Shift+End`/`Control+Home`/`Control+End`/`Control+A` to Mac editing commands (scroll, document-wide selection, Emacs moves) instead of Linux-style caret moves. The keystrokes stay real — they exercise the caret-move `history.seal()` path — only the key name switches to the `Meta+Arrow…`/`Meta+A` equivalent on macOS.
- Manual tier only: the Electron shell persists localStorage per profile, so a real restart keeping the text is manual evidence (`manual-signature.png`).

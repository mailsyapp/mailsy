---
name: verify-mailsy
description: Drive and prove the Mailsy Electron mail client (React renderer + Gmail IPC). Reach for it when verifying inbox, search, thread reading, or reply/forward/send behavior, or before claiming any renderer/main change works.
---

# Verify Mailsy

Mailsy is an Electron desktop app (`npm run dev`): a React renderer (`src/renderer/src/`) talks through a preload bridge (`window.api`) to main-process IPC handlers (`src/main/`) that call the Gmail API with OAuth tokens. There is no repo test suite (no Playwright/Cypress/Vitest specs); this skill's harness *is* the test tooling.

Default scripted verification runs the **real renderer code** in headless Chromium against a **fixture `window.api` mock** — no Google account, no network, no quota cost. The packaged mode below additionally runs all mapped journeys in the actual Electron executable with fixture IPC. The live Gmail path remains a documented manual tier.

## Paths

All paths below are relative to the skill directory `.agents/skills/verify-mailsy/`. `REPO` is the checkout root: `git rev-parse --show-toplevel` from inside the checkout, or `VERIFY_MAILSY_REPO` when the skill lives outside the checkout (e.g. a global skills dir).

- Scaffold Vite config: `scaffold/vite.verify.config.mjs` (serves the real `src/renderer/`, clearly marked verification scaffolding)
- Fixture API mock: `fixtures/api-mock.js` (injected before page scripts run; implements `signIn/isSignedIn/listFolder/getMessage/getThread/sendEmail/sendDraft` over in-memory mail)
- Doctor: `scripts/doctor.sh` (read-only)
- Server: `scripts/serve.sh start|stop` (disposable port, PID file in `/tmp`)
- Driver: `scripts/drive.mjs` (Playwright; needs `drive/node_modules`, installed once)
- Packaged adapter: `scripts/packaged.mjs` (launches an unmodified packaged executable with isolated fixture IPC)
- Feature map: `features/` (the maintained verification source — read it before driving)
- Evidence: `artifacts/<run-id>/` (survives cleanup; never delete; gitignored — evidence lives on the machine, not in git)

## Trying it by hand in a browser

To click around the real renderer with the fixture mailbox (no Google account, no Playwright), start the scaffold server with the mock injected into the page:

```bash
VERIFY_MAILSY_MOCK=1 VERIFY_MAILSY_PORT=4317 .agents/skills/verify-mailsy/scripts/serve.sh start
# open http://127.0.0.1:4317/ — signed in, showing the seed mailbox
.agents/skills/verify-mailsy/scripts/serve.sh stop
```

`VERIFY_MAILSY_MOCK=1` makes the scaffold config prepend an import of `fixtures/api-mock.js` to the app entry, so the mock runs before the app reads `window.api`. Without it, `serve.sh` serves the page with no `window.api`, which is only useful for `drive.mjs`, since the driver injects the mock itself. All state is in memory, so reloading the page resets the mailbox.

## Launch

Each run gets an ID and an isolated server. Do not reuse another run's port or PID file, and never drive an instance you did not start.

```bash
export RUN_ID="run-$(date +%s)"
export VERIFY_MAILSY_PORT=4317   # pick a free port per concurrent run
./scripts/serve.sh start         # prints URL, waits until HTTP 200
```

Ready means: `serve.sh start` exits 0 and prints `READY <url>`. It serves the unmodified renderer sources; the only scaffold is the Vite config wrapper and the injected `window.api` mock. Teardown:

```bash
./scripts/serve.sh stop
```

`stop` kills only the PID recorded in `/tmp/verify-mailsy-$RUN_ID/server.pid`. Never kill by process name. `stop` never touches `artifacts/`.

Google OAuth (`.env` `MAIN_VITE_GOOGLE_CLIENT_ID/SECRET`) is **not** required for scripted runs — the mock bypasses auth with `isSignedIn() === true`. It is required only for the manual live tier (below).

## Doctor

Run first whenever anything looks off, and before every drive. Read-only; it changes nothing.

```bash
mkdir -p "artifacts/$RUN_ID"    # evidence dir first: the script itself writes nothing
./scripts/doctor.sh > "artifacts/$RUN_ID/doctor.log"
```

It changes nothing; the redirect is how the run's evidence gets the doctor output — the script itself writes no files.
It checks: node/npm present, `REPO/node_modules` installed, scaffold + fixture files exist, Playwright browser binary cached, chosen port free or owned by `$RUN_ID`, and (if a server is running) the server URL answers HTTP 200. Non-zero exit names the unmet precondition — fix that, do not work around it.

## Drive

The driver runs one mapped feature against the running scaffold server and writes evidence. `RUN_ID` and `VERIFY_MAILSY_PORT` must match the `serve.sh start` invocation.

```bash
node scripts/drive.mjs --feature inbox --run-id "$RUN_ID" --port "$VERIFY_MAILSY_PORT"
node scripts/drive.mjs --feature search --run-id "$RUN_ID" --port "$VERIFY_MAILSY_PORT"
```

Available `--feature` values mirror the map: `sign-in`, `sign-out`, `inbox`, `search`, `search-state`, `read-thread`, `compose-send`, `compose-new`, `contact-autocomplete`, `drafts`, `draft-autosave`, `draft-attachments-safe`, `forward-attachments`, `delete-draft`, `delete-to-trash`, `archive`, `mark-read`, `starred`, `all-mail`, `reply-all`, `cc-bcc`, `spam`, `snooze`, `snooze-emulation`, `snooze-wake`, `category-views`, `unread-bold`, `sidebar`, `sidebar-expanded`, `labels`, `refresh`, `pagination`, `background-work`, `attachments`, `inline-images`, `signature`, `rich-text`, `implicit-submit`. Each journey uses stable handles only — ARIA roles and accessible names (`Search emails` searchbox, `Inbox`/`Drafts` complementary landmarks, `Clear search` button, `reply`/`forward` buttons, `Send` button, `Compose email`/`Draft` headings, recipient comboboxes and contact-suggestion listboxes, `Email content` region). No coordinates, no tab order.

Proof standards (every run):

- Exercise the real user path through the rendered UI. Never call the mock or IPC directly to fake a pass.
- Capture the action and the resulting state: ARIA snapshot + screenshot per journey step that matters, named by feature and step.
- Verify side effects, not just pixels: for send, read back the mock's recorded outbox (`window.__sent`) from a second assertion after the `Message sent.` status appears.
- The mock only stands in for the production boundary (Gmail API + OAuth). It must never contain app logic.
- If a journey's precondition is missing from the fixtures, the driver fails loudly with the reason and the failure goes in that feature's `Gotchas`. Never weaken the journey to make it pass.

## Evidence

After each drive, confirm the artifacts exist — cleanup must never eat the proof:

```
artifacts/<run-id>/<feature>.aria.txt    # accessibility snapshot at the proving step
artifacts/<run-id>/<feature>.png         # screenshot with app content visible
artifacts/<run-id>/<feature>.log         # driver transcript: actions, assertions, exit code
artifacts/<run-id>/doctor.log            # doctor output for this run
```

Each artifact records the feature ID and entry point used (the driver logs its exact command line first).

## Cleanup

```bash
./scripts/serve.sh stop
ls artifacts/<run-id>/   # proof still here — a cleanup that eats the proof fails the run
```

Remove `/tmp/verify-mailsy-$RUN_ID/` only via `serve.sh stop`. Fixture mutations reset automatically: the mock holds all state in memory, so every server restart starts from the seed mailbox.

## Packaged Electron with fixtures (Linux)

Build the real production renderer, preload, main process and ASAR with
`source ~/.nvm/nvm.sh && npm run build:unpack` from the repository root.
The Linux executable is `dist/linux-unpacked/mailsy`; electron-builder also
supports AppImage/deb via `npm run build:linux`.

With an available Linux display (`DISPLAY`, or an Xvfb session), run from the
repository root, without starting Vite:

```bash
.agents/skills/verify-mailsy/scripts/doctor.sh --executable "$PWD/dist/linux-unpacked/mailsy"
node .agents/skills/verify-mailsy/scripts/drive.mjs --feature signature \
  --run-id packaged-signature --executable "$PWD/dist/linux-unpacked/mailsy"
```

All 38 mapped features are supported, including `sign-in --signed-out`.
`drive.mjs` registers each feature's journey by ID and checks the executed
journey's ID against the request; unknown IDs and mismatches fail the run.
Run each with its own run ID. Their journey assertions and
screenshots are identical to the Chromium tier; `--port` is not required.
Run `doctor.sh --executable <packaged-binary>` before driving. It checks the
fixture, Playwright library, and that the packaged executable exists and has
execute permission; it skips the Chromium cache, Vite dependencies/config,
and scaffold port checks. No-argument doctor runs retain the scaffold checks.
Packaged mode also requires an available display at launch.

From the repository root, run every feature serially against an AppImage,
its extracted `AppRun`, or the deb-installed `/usr/bin/mailsy` without
starting a scaffold server:

```bash
RUN_ID=packaged-appimage .agents/skills/verify-mailsy/scripts/run-all.sh \
  --executable "$PWD/dist/mailsy-0.1.0.AppImage"
RUN_ID=packaged-deb .agents/skills/verify-mailsy/scripts/run-all.sh --executable /usr/bin/mailsy
RUN_ID=packaged-targeted .agents/skills/verify-mailsy/scripts/run-all.sh \
  --executable "$PWD/dist/linux-unpacked/mailsy" \
  --features draft-attachments-safe,drafts,search-state,snooze-wake
```

Omit `--features` to run every feature. IDs can be separated by commas or
whitespace; empty lists, unknown IDs and duplicate IDs are rejected.
The runner prints pass/fail totals and applies `--signed-out` only to the
sign-in journey. Transcripts and preflight live in `artifacts/<run-id>/`; each journey's screenshots,
profile and final IPC counts live in `artifacts/<run-id>-<feature>/`.

`scripts/packaged.mjs` uses Playwright `_electron.launch({ executablePath })`.
Each launch creates a fresh user-data/config profile under the run's artifacts
and verifies the original native auth bridge reports signed out. It verifies
`app.isPackaged`, an `app.asar` file URL, and the read-only preload API. The
existing fixture runs in a separate namespace, leaving `window.api` intact;
test-installed main-process IPC handlers forward packaged preload calls to
that fixture namespace. Fixture recording arrays remain readable by the
unchanged journeys. Production source, preload, and ASAR are never patched.
Gmail invokes, including `gmail:draft-exists`, use fixture handlers. Any
unintercepted native Gmail handler is blocked and its channel is recorded in
`packaged.json`; even a renderer-caught rejection fails the run.

Signed-out fixtures override only the separate fixture auth methods, never
the native preload API. Clock-driven journeys install Playwright's clock
before reloading the packaged renderer. Fixture sync pushes travel through
a test binding to main, then the native `gmail:sync-result` IPC event and
preload subscription. Background query recording wraps the fixture method
behind native IPC because the real `window.api` is read-only.

This tests packaged renderer behavior and real preload/IPC serialization,
not the production Gmail handlers: those handlers are replaced for the test.
The fresh profile has no OAuth token, so native background sync remains
signed out; HTTP(S) requests from Electron sessions are also blocked. Native
dialogs, production clock/focus sync triggers, live Gmail, and persistent
real-account behavior are not covered. Pushed fixture results exercise the
native event transport, not Gmail history parsing. `packaged.json` records the
artifact URL, Electron version, isolated profile, and intercepted IPC counts.
The driver refreshes this evidence in `finally`, before closing Electron,
on both journey success and failure. If Electron has crashed or the final
snapshot cannot be written, the driver reports the evidence failure instead
of silently treating the launch snapshot as final counts.

## Manual tier: live Electron + real Gmail

The Chromium tier does not cover the Electron shell. Packaged fixture runs exercise the shell and preload for the listed journeys, but neither tier covers production Gmail handlers, the OAuth loopback server, `safeStorage` token persistence, native dialogs, or real Gmail quota behavior. When a change touches those, verify by hand and note it as manual-tier evidence:

1. `npm run dev` from the repo root, wait for the app window.
2. `Sign in with Google` opens the system browser; approve; the window loads the real inbox.
3. Exercise the changed path once against the live mailbox, screenshot the result into `artifacts/<run-id>/manual-<feature>.png`.
4. Never run two live instances against the same Gmail account concurrently (per-user rate limits); scripted mock runs are unaffected and may run in parallel.

## Helpers

Every helper is executable and invoked exactly as shown above: `scripts/doctor.sh`, `scripts/serve.sh start|stop`, `node scripts/drive.mjs --feature <id> --run-id <id> --port <n>`. The driver needs its dependency once: `npm --prefix drive install` (Playwright + Chromium download, cached in `~/.cache/ms-playwright`). A helper you have to reverse-engineer is not a helper — if the invocation differs, fix this file.

## Scratch probes (reference only)

Everything outside the helpers above is one-off scratch kept for reference, not the maintained surface. Known assumptions:

- `drive/*.mjs` probes mix two transports: scaffold-server runs (default or argv port) and `chromium.connectOverCDP('http://127.0.0.1:9222')` against a live dev-mode Electron window (`--remote-debugging-port=9222`). Expect to edit ports before reuse.
- `scripts/ccbcc-probe.mjs` drives the scaffold server at `$VERIFY_MAILSY_PORT` (default 4317, or its argv); `scripts/live-probe.mjs` drives the live app over CDP (argv: `<run-dir> [cdp-port]`, watchdog at 150s).
- Both `scripts/*.mjs` probes resolve Playwright from `drive/node_modules` — the one `npm --prefix drive install` above must exist. Nothing else in `scripts/` ships a dependency.

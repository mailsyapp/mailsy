# mailsy loops (prototype)

A command-line prototype that reads one Gmail account and keeps a list of open loops:
things you owe someone and things someone owes you. It has no UI and is separate from the
Electron app.

- **Read-only.** The CLI asks Google for `gmail.readonly` and nothing else, refuses any token
  that carries another scope, and calls only Gmail read methods. It cannot send, change,
  label or delete mail.
- **Local.** Mail, loops and logs live in one SQLite file in `~/.mailsy-loops/`. There is
  no telemetry. The only data that leaves the machine is the message text sent to the
  model you configure; point it at a local server to keep that on the machine too.

## Setup

Needs Node 22.18 or newer (it uses Node's built-in SQLite and runs TypeScript directly).

```sh
npm ci
alias mailsy="node $PWD/loops/bin/mailsy.mjs"   # or: npm run mailsy -- <command>
```

Settings are read from the shell, the repo `.env`, or `~/.mailsy-loops/.env`:

| Variable                                                 | Purpose                        | Default                                            |
| -------------------------------------------------------- | ------------------------------ | -------------------------------------------------- |
| `MAILSY_GOOGLE_CLIENT_ID`, `MAILSY_GOOGLE_CLIENT_SECRET` | Google OAuth desktop client    | the app's `MAIN_VITE_GOOGLE_CLIENT_ID` / `_SECRET` |
| `OPENROUTER_API_KEY` or `MAILSY_LLM_API_KEY`             | model API key                  | none                                               |
| `MAILSY_LLM_BASE_URL`                                    | any OpenAI-compatible endpoint | `https://openrouter.ai/api/v1`                     |
| `MAILSY_LLM_MODEL`                                       | model name                     | see `loops/config.ts`                              |
| `MAILSY_BACKFILL_DAYS`                                   | first-sync window              | `30`                                               |
| `MAILSY_LOOPS_DIR`                                       | data folder                    | `~/.mailsy-loops`                                  |

For Hack Club AI (keys starting `sk-hc-`): `MAILSY_LLM_BASE_URL=https://ai.hackclub.com/proxy/v1`

For OpenRouter and Hack Club AI, every request carries `provider: { zdr: true, data_collection: "deny" }`,
so it is routed only to hosts on OpenRouter's zero-data-retention list and fails rather than
fall back to another host. This does not cover the gateway itself: Hack Club AI keeps a log of
requests in its dashboard. Use your own OpenRouter key or a local model if that matters.

For a local model, for example Ollama: `MAILSY_LLM_BASE_URL=http://localhost:11434/v1`
and `MAILSY_LLM_MODEL=<model>`; no key is needed.

## OAuth steps

1. In Google Cloud Console, use the project that owns the mailsy OAuth client (or create a
   project, enable the Gmail API, and create an OAuth client of type "Desktop app").
2. On the OAuth consent screen, add the scope `.../auth/gmail.readonly`, and add your
   Gmail address as a test user while the app is in testing.
3. Put the client ID and secret in `.env` (table above).
4. Run `mailsy sync`. It prints a Google URL and opens it. Approve "View your email
   messages and settings". Google redirects to a one-time local address and the terminal
   continues.

The refresh token is saved to `~/.mailsy-loops/token.json`, readable only by you. It is
separate from the Electron app's token. `mailsy logout` deletes it. In testing mode Google
expires refresh tokens after 7 days, so you may be asked to sign in again near the end of
the test.

## Commands

```
mailsy sync [--watch [minutes]] [--no-llm]
mailsy loops [--owe | --owed] [--all]
mailsy decide [--all] [--filed]
mailsy person <name>
mailsy explain <loop-id>
mailsy correct <loop-id> <wrong | closed | not-a-loop | reopen>
mailsy add <owe | owed> <person> <action...> [--deadline YYYY-MM-DD] [--message <id>]
mailsy report [--days 7] [--json]
```

- `sync`: the first run backfills 30 days; later runs fetch only what Gmail's history ID
  says is new. Each new message is then read once by the extractor, and inbound mail gets
  a suggestion. Re-running is safe: messages, extractions and suggestions are stored once.
  The first run reads the whole backfill through the model, oldest first, so that loops
  already resolved are closed; expect it to take a while.
- `decide`: shows each of today's inbound messages with the suggested decision, the
  reason and the quoted line. Enter accepts; `r w s f d` records a different decision.
  Bulk mail is filed for you; `--filed` lists it so you can overrule it.
- `correct`: `wrong` (a loop, but the person, direction or action is wrong) and
  `not-a-loop` both count against precision. `closed` means you closed it by hand.
  `reopen` means it was closed wrongly.
- `add`: records a loop the extractor missed.

## In the app

The same data is shown in the Electron app: `npm run dev`, then the `Open loops` button at the top of the left rail. It has four tabs (Loops, Decide, People, Report), a `Sync loops` button, and the same corrections as the CLI (`Done`, `Wrong`, `Not a loop`, `Reopen`, `Add a missed loop`). The app and the CLI share one database, so either can be used during the 7-day test.

In the app, Open loops uses the inbox sign-in, so there is no second Google prompt. That sign-in carries `gmail.modify`, so here read-only is enforced by the code rather than by Google: sync goes through the same `GmailReader` as the CLI, which has only read methods. The CLI still uses its own `gmail.readonly` grant. The model key can be set in `.env` as above or under `Model settings`.

## How it decides

The prompts are `loops/prompts/extract.md` and `loops/prompts/triage.md`. The model
provider is the two-member interface in `loops/llm/provider.ts`. These checks are in code
(`loops/extract.ts`, `loops/rules.ts`), not left to the model:

- A loop is rejected unless its evidence quote appears word for word in the message.
- A deadline is kept only if the quoted deadline phrase appears word for word.
- Courtesies ("let me know if you need anything") are rejected.
- Automated mail with no deadline wording is never sent to the model; with it, a loop
  needs a verified deadline.
- The model can close only loops it was shown as open: at confidence 0.75 in the same
  thread, 0.9 across threads.
- Confidence below 0.75 keeps the loop and flags it.

Rejections are logged with the raw model output in the `extractions` table.

## The 7-day test

1. Day 0: `mailsy sync`, then read `mailsy loops`. Correct what is wrong and `mailsy add`
   what is missing, so the starting list is trusted.
2. Leave `mailsy sync --watch 5` running in a terminal (or run `mailsy sync` when you sit
   down).
3. Each day, before opening Gmail:
   - `mailsy decide` and record a decision for each message.
   - `mailsy loops` and fix anything wrong with `mailsy correct`. Use `mailsy explain`
     when a loop is unclear.
   - When you notice a commitment in Gmail that is not on the list, `mailsy add` it.
   - `mailsy report`.
4. After 7 days, `mailsy report --days 7`. The bar: loop precision at or above 85%, and
   few missed loops.

Report lines:

- **Loop precision**: extracted loops you did not mark `wrong` or `not-a-loop`, over all
  extracted loops. A loop you never looked at counts as correct, so review the list daily.
- **Missed loops**: loops you added by hand.
- **Closed automatically / by hand**, plus automatic closes you reopened.
- **Suggestions accepted**: of the suggestions you decided on, how many you left as is.
- **Email to decision**: median time from the email's date to your decision.

## Fixtures and tests

`loops/fixtures/threads.json` holds 49 labeled threads. `npm test` runs the guard, sync,
closing, triage, people and report tests with a scripted model, and replays saved model
outputs over the fixtures.

```sh
npm run loops:eval               # live run against the configured model, prints a score
npm run loops:eval -- --record   # same, and saves the outputs that `npm test` replays
npm run loops:eval -- --replay   # score the saved outputs, no network
```

Re-record after changing a prompt, a fixture or the model.

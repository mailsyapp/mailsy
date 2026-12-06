import fs from 'node:fs'
import { loadConfig } from './config.ts'
import { formatEval, RECORDINGS_FILE, runFixtures } from './evalFixtures.ts'
import { createProvider } from './llm/index.ts'
import { createRecordingProvider, createReplayProvider } from './llm/replay.ts'

// npm run loops:eval            live run against the configured model
// npm run loops:eval -- --record  live run, and save the model outputs the tests replay
// npm run loops:eval -- --replay  no network: score the saved outputs
const args = process.argv.slice(2)
const only = args.find((arg) => !arg.startsWith('--'))
if (args.includes('--replay')) {
  if (!fs.existsSync(RECORDINGS_FILE))
    throw new Error('No recorded outputs yet. Run with --record first.')
  console.log(formatEval(await runFixtures(createReplayProvider(RECORDINGS_FILE), { only })))
} else {
  const live = createProvider(loadConfig())
  const recorder = args.includes('--record') ? createRecordingProvider(live, RECORDINGS_FILE) : null
  console.log(`Model: ${live.model}`)
  const summary = await runFixtures(recorder ?? live, { only })
  recorder?.save()
  console.log(formatEval(summary))
  if (summary.precision < 0.85) process.exitCode = 1
}

import crypto from 'node:crypto'
import fs from 'node:fs'
import type { LlmProvider, LlmRequest } from './provider.ts'

type Recordings = Record<string, string>

export function requestKey(request: LlmRequest): string {
  return crypto
    .createHash('sha256')
    .update(`${request.system}\n\u0000\n${request.user}`)
    .digest('hex')
}

function load(file: string): Recordings {
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as Recordings) : {}
}

export function createReplayProvider(file: string): LlmProvider {
  const recordings = load(file)
  return {
    model: 'replay',
    async complete(request) {
      const output = recordings[requestKey(request)]
      if (output === undefined) {
        throw new Error(
          'No recorded model output for this prompt. The prompt or fixtures changed: re-record with `npm run loops:eval -- --record`.'
        )
      }
      return output
    }
  }
}

export function createRecordingProvider(
  inner: LlmProvider,
  file: string
): LlmProvider & { save(): void } {
  const used: Recordings = {}
  return {
    model: inner.model,
    async complete(request) {
      const output = await inner.complete(request)
      used[requestKey(request)] = output
      return output
    },
    save() {
      const sorted = Object.fromEntries(Object.entries(used).sort(([a], [b]) => a.localeCompare(b)))
      fs.writeFileSync(file, `${JSON.stringify(sorted, null, 2)}\n`)
    }
  }
}

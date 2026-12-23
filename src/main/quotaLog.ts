import { app } from 'electron'
import { is } from '@electron-toolkit/utils'
import { appendFileSync, mkdirSync } from 'fs'
import { join } from 'path'

export interface QuotaCall {
  method: string
  cost: number
  site: string
}

let startedAt: number | null = null
let logPath: string | null = null

export function startQuotaLog(): void {
  if (!is.dev) return
  startedAt = Date.now()
  const directory = app.getPath('logs')
  mkdirSync(directory, { recursive: true })
  logPath = join(directory, 'quota.log')
}

export function logQuotaCall(call: QuotaCall): void {
  if (!is.dev || startedAt === null || logPath === null) return
  if (Date.now() - startedAt > 60_000) return
  appendFileSync(
    logPath,
    `${new Date().toISOString()}\t${call.method}\t${call.cost}\t${call.site}\n`
  )
}

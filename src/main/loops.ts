import { app } from 'electron'
import path from 'node:path'
import * as view from '../../loops/app.ts'
import { ensureDataDir, loadConfig, saveModelSettings } from '../../loops/config.ts'
import type { Config } from '../../loops/config.ts'
import { openDb } from '../../loops/db.ts'
import { createGmailReader } from '../../loops/gmail.ts'
import type { Db } from '../../loops/db.ts'
import { setPromptText } from '../../loops/prompts.ts'
import extractPrompt from '../../loops/prompts/extract.md?raw'
import triagePrompt from '../../loops/prompts/triage.md?raw'
import type {
  LoopCorrection,
  LoopDetail,
  LoopItem,
  LoopPerson,
  LoopsModelSettings,
  LoopsReport,
  LoopsStatus,
  LoopsSyncResult,
  LoopSuggestion,
  NewLoopRequest
} from '../shared/loops'
import { getOAuthClient, invalidateStoredGrant, isSignedIn } from './auth'

setPromptText('extract', extractPrompt)
setPromptText('triage', triagePrompt)

let db: Db | null = null
let syncing: Promise<LoopsSyncResult> | null = null

function config(): Config {
  return loadConfig(process.env, [path.join(app.getAppPath(), '.env')])
}

function database(): Db {
  if (!db) {
    const loaded = config()
    ensureDataDir(loaded)
    db = openDb(loaded.dbPath)
  }
  return db
}

export function closeLoopsDb(): void {
  db?.close()
  db = null
}

export const loopsStatus = (): LoopsStatus =>
  view.status(config(), database(), syncing !== null, isSignedIn())

async function syncWithInboxSignIn(): Promise<LoopsSyncResult> {
  if (!isSignedIn()) throw new Error('Sign in with Google first.')
  try {
    return await view.runSync(config(), database(), createGmailReader(getOAuthClient()))
  } catch (error) {
    if (!/invalid_grant/.test(String((error as Error).message))) throw error
    invalidateStoredGrant()
    throw new Error('Google no longer accepts the stored sign-in. Sign in again.', {
      cause: error
    })
  }
}

export function loopsSaveModel(settings: LoopsModelSettings): void {
  saveModelSettings(config(), settings)
}

export function loopsSync(): Promise<LoopsSyncResult> {
  syncing ??= syncWithInboxSignIn().finally(() => {
    syncing = null
  })
  return syncing
}

export const loopsList = (includeResolved: boolean): LoopItem[] =>
  view.listLoops(database(), { includeResolved })

export const loopsDetail = (id: number): LoopDetail => view.loopDetail(database(), id)

export const loopsCorrect = (id: number, kind: LoopCorrection): string =>
  view.correct(database(), id, kind)

export const loopsAdd = (input: NewLoopRequest): number => view.addLoop(database(), input)

export const loopsSuggestions = (autoFiled: boolean): LoopSuggestion[] =>
  view.listSuggestions(database(), { sinceMs: view.startOfToday(), autoFiled })

export const loopsDecide = (id: number, choice: string): void =>
  view.recordDecision(database(), id, choice)

export const loopsPeople = (): LoopPerson[] => view.listPeople(database())

export const loopsPersonLoops = (personId: number): LoopItem[] =>
  view.listLoops(database(), { includeResolved: true, personId })

export const loopsReport = (days: number): LoopsReport => view.report(database(), days)

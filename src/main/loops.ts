import { app } from 'electron'
import path from 'node:path'
import * as view from '../../loops/app.ts'
import { signIn, signOut } from '../../loops/auth.ts'
import { ensureDataDir, loadConfig, saveModelSettings } from '../../loops/config.ts'
import type { Config } from '../../loops/config.ts'
import { openDb } from '../../loops/db.ts'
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
import { resolveOAuthCredentials } from './auth'

setPromptText('extract', extractPrompt)
setPromptText('triage', triagePrompt)

let db: Db | null = null
let syncing: Promise<LoopsSyncResult> | null = null

function config(): Config {
  const loaded = loadConfig(process.env, [path.join(app.getAppPath(), '.env')])
  if (!loaded.googleClientId || !loaded.googleClientSecret) {
    const credentials = resolveOAuthCredentials()
    if (credentials) {
      loaded.googleClientId = credentials.clientId
      loaded.googleClientSecret = credentials.clientSecret
    }
  }
  return loaded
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

export const loopsStatus = (): LoopsStatus => view.status(config(), database(), syncing !== null)

export async function loopsSignIn(): Promise<void> {
  await signIn(config(), () => {})
}

export function loopsSignOut(): void {
  signOut(config())
}

export function loopsSaveModel(settings: LoopsModelSettings): void {
  saveModelSettings(config(), settings)
}

export function loopsSync(): Promise<LoopsSyncResult> {
  syncing ??= view.runSync(config(), database()).finally(() => {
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

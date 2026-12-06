export type LoopDirection = 'i_owe' | 'owed_to_me'
export type LoopStatus = 'open' | 'closed' | 'dropped'
export type LoopCorrection = 'wrong' | 'closed' | 'not-a-loop' | 'reopen'
export type LoopDecision = 'reply' | 'wait' | 'schedule' | 'file' | 'drop'

export interface LoopItem {
  id: number
  direction: LoopDirection
  counterparty: string
  action: string
  deadline: string | null
  deadlineQuote: string | null
  evidenceQuote: string
  status: LoopStatus
  confidence: number
  flagged: boolean
  flagReason: string | null
  closedHow: 'auto' | 'manual' | null
  closingQuote: string | null
  origin: 'extracted' | 'manual'
  createdAt: number
  closedAt: number | null
  sourceSubject: string | null
  markedWrong: boolean
}

export interface LoopHistoryEntry {
  type: string
  at: number
  quote: string | null
  reason: string | null
  subject: string | null
  from: string | null
}

export interface LoopDetail {
  loop: LoopItem
  history: LoopHistoryEntry[]
}

export interface LoopSuggestion {
  id: number
  fromName: string
  fromEmail: string
  subject: string
  date: number
  decision: LoopDecision
  reason: string
  evidenceQuote: string
  evidenceVerified: boolean
  bucket: string | null
  autoFiled: boolean
  myDecision: LoopDecision | null
  loops: { id: number; type: string; action: string }[]
}

export interface LoopPerson {
  id: number
  name: string
  email: string
  openIOwe: number
  openOwedToMe: number
  closed: number
  lastContact: number | null
  typicalReplyMs: number | null
  replySamples: number
}

export interface LoopsReport {
  days: number
  extractedLoops: number
  markedWrong: number
  markedNotALoop: number
  precision: number | null
  flaggedLoops: number
  missedAddedByHand: number
  closedAuto: number
  closedManual: number
  autoClosesReopened: number
  suggestionsDecided: number
  suggestionsAccepted: number
  acceptance: number | null
  autoFiled: number
  medianEmailToDecisionMs: number | null
  messagesProcessed: number
  rejectedOperations: number
  daily: { day: string; loops: number; bad: number; decided: number; accepted: number }[]
}

export interface LoopsStatus {
  signedIn: boolean
  googleClientConfigured: boolean
  accountEmail: string | null
  modelConfigured: boolean
  modelBaseUrl: string
  model: string
  lastSyncAt: number | null
  syncing: boolean
  openIOwe: number
  openOwedToMe: number
  toDecide: number
}

export interface LoopsModelSettings {
  newApiKey: string
  baseUrl: string
  model: string
}

export interface LoopsSyncResult {
  newMessages: number
  messagesRead: number
  loopsCreated: number
  loopsClosed: number
  suggestions: number
  modelError: string | null
}

export interface NewLoopRequest {
  direction: LoopDirection
  person: string
  action: string
  deadline: string | null
}

export interface LoopsApi {
  status(): Promise<LoopsStatus>
  signIn(): Promise<void>
  signOut(): Promise<void>
  saveModel(settings: LoopsModelSettings): Promise<void>
  sync(): Promise<LoopsSyncResult>
  list(includeResolved: boolean): Promise<LoopItem[]>
  detail(id: number): Promise<LoopDetail>
  correct(id: number, kind: LoopCorrection): Promise<string>
  add(input: NewLoopRequest): Promise<number>
  suggestions(autoFiled: boolean): Promise<LoopSuggestion[]>
  decide(id: number, choice: LoopDecision): Promise<void>
  people(): Promise<LoopPerson[]>
  personLoops(personId: number): Promise<LoopItem[]>
  report(days: number): Promise<LoopsReport>
}

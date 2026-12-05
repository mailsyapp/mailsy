import type { MessageRow } from './db.ts'

export const FLAG_BELOW = 0.75
export const CLOSE_SAME_THREAD_MIN = 0.75
export const CLOSE_OTHER_THREAD_MIN = 0.9

const DEADLINE_CUE =
  /\b(due|overdue|past due|expir\w+|renew\w*|deadline|final notice|action required|respond by|reply by|rsvp|submit\w* by|pay(ment)? by|no later than|(by|before|until) (today|tomorrow|tonight|eod|cob|end of|close of|this|next|mon|tue|wed|thu|fri|sat|sun|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|the \d|\d)\w*|must be (paid|received|submitted|completed))\b/i

export function hasDeadlineCue(message: Pick<MessageRow, 'subject' | 'body_text'>): boolean {
  return DEADLINE_CUE.test(`${message.subject}\n${message.body_text}`)
}

const COURTESY = [
  /let me know if (you|there)('s| is| are)? ?(need|have|want|anything|any (questions|issues|concerns))/i,
  /let me know if you (need|have|want) (anything|any|more|something)/i,
  /feel free to (reach out|ask|contact|ping|get in touch)/i,
  /(don'?t|do not) hesitate to/i,
  /if you have any (questions|concerns|issues)/i,
  /happy to help (if|with anything)/i
]

export function isCourtesy(quote: string): boolean {
  return COURTESY.some((pattern) => pattern.test(quote))
}

export function normalizeForMatch(text: string): string {
  return text
    .replace(/[\u2018\u2019\u201B\u2032]/g, "'")
    .replace(/[\u201C\u201D\u2033]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function cleanQuote(quote: unknown): string {
  if (typeof quote !== 'string') return ''
  return normalizeForMatch(quote)
    .replace(/^["']+|["']+$/g, '')
    .trim()
}

export function quoteAppearsIn(quote: string, sources: string[], minLength = 6): boolean {
  const needle = cleanQuote(quote)
  if (needle.length < minLength) return false
  return sources.some((source) => normalizeForMatch(source).includes(needle))
}

export function validDeadline(value: unknown, messageDateMs: number): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const ms = Date.parse(`${value}T12:00:00Z`)
  if (!Number.isFinite(ms)) return null
  if (new Date(ms).toISOString().slice(0, 10) !== value) return null
  const day = 86_400_000
  if (ms < messageDateMs - 2 * day || ms > messageDateMs + 3 * 365 * day) return null
  return value
}

const STOPWORDS = new Set(
  'a an the to of for and or on in at by with from my me i you your our their his her its is are be this that it about as up'.split(
    ' '
  )
)

function tokens(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((word) => word.length > 1 && !STOPWORDS.has(word))
      .map((word) => word.replace(/(ing|ed|es|s)$/, ''))
  )
}

// Words of the counterparty's name are ignored, so "Send Priya the quote" and
// "Send Priya the invoice" stay two loops.
export function actionSimilarity(a: string, b: string, ignore = ''): number {
  const skip = tokens(ignore)
  const left = new Set([...tokens(a)].filter((token) => !skip.has(token)))
  const right = new Set([...tokens(b)].filter((token) => !skip.has(token)))
  if (left.size === 0 || right.size === 0) return 0
  let shared = 0
  for (const token of left) if (right.has(token)) shared++
  return shared / (left.size + right.size - shared)
}

const RECEIPT =
  /\b(receipt|invoice|order (confirm\w*|number|#)|your order|payment (received|confirm\w*|successful)|purchase|refund\w*|shipped|out for delivery|delivered|booking confirm\w*|e-?ticket|statement)\b/i

export function bulkBucket(message: MessageRow): {
  bucket: 'receipts' | 'newsletters' | 'notifications'
  why: string
} {
  const receipt = RECEIPT.exec(message.subject) ?? RECEIPT.exec(message.body_text.slice(0, 600))
  if (receipt) return { bucket: 'receipts', why: `mentions "${receipt[0]}"` }
  const signal = message.automated_reason ?? ''
  if (/List-Unsubscribe|List-Id|promotions|Precedence/i.test(signal)) {
    return { bucket: 'newsletters', why: 'mailing-list mail' }
  }
  return { bucket: 'notifications', why: 'automated notification' }
}

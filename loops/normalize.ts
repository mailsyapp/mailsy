import type { gmail_v1 } from 'googleapis'
import { collectBodies, decodeBody } from '../src/main/mail/mime.ts'
import type { MessageBodies } from '../src/main/mail/mime.ts'
import { decodeHtmlEntities } from '../src/main/mail/entities.ts'

export interface Address {
  name: string
  email: string
}

export interface NormalizedMessage {
  id: string
  threadId: string
  rfcMessageId: string
  from: Address
  to: Address[]
  cc: Address[]
  dateMs: number
  subject: string
  bodyText: string
  isFromMe: boolean
  isAutomated: boolean
  automatedReason: string | null
  attachments: string[]
  labelIds: string[]
}

export function parseAddressList(header: string): Address[] {
  const parts: string[] = []
  let current = ''
  let quoted = false
  let angle = false
  for (const char of header) {
    if (char === '"') quoted = !quoted
    else if (!quoted && char === '<') angle = true
    else if (!quoted && char === '>') angle = false
    if (char === ',' && !quoted && !angle) {
      parts.push(current)
      current = ''
    } else current += char
  }
  parts.push(current)
  const addresses: Address[] = []
  for (const part of parts) {
    const text = part.trim()
    if (!text) continue
    const match = /^(.*)<([^<>]+)>\s*$/.exec(text)
    const email = (match ? match[2]! : text).trim().toLowerCase()
    if (!email.includes('@')) continue
    const name = match
      ? match[1]!
          .trim()
          .replace(/^"(.*)"$/, '$1')
          .replace(/\\"/g, '"')
          .trim()
      : ''
    addresses.push({ name, email })
  }
  return addresses
}

export function htmlToText(html: string): string {
  const withoutQuotes = html
    .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, '')
    .replace(/<div[^>]*class="[^"]*gmail_quote[\s\S]*$/i, '')
    .replace(/<blockquote[\s\S]*<\/blockquote>/gi, '')
  const text = withoutQuotes
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6]|table)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<[^>]+>/g, '')
  return decodeHtmlEntities(text).replace(/\u00a0/g, ' ')
}

const QUOTE_HEADER_PATTERNS = [
  /^On .{5,200}wrote:\s*$/i,
  /^-{2,}\s*Original Message\s*-{2,}\s*$/i,
  /^-{2,}\s*Forwarded message\s*-{2,}\s*$/i,
  /^_{10,}\s*$/,
  /^Le .{5,200}a écrit\s*:\s*$/i,
  /^Am .{5,200}schrieb.*:\s*$/i
]

const SIGNATURE_PATTERNS = [
  /^--\s?$/,
  /^Sent from my \S+/i,
  /^Sent from (Mail|Outlook|Gmail|Yahoo) /i,
  /^Get Outlook for /i,
  /^Sent via /i
]

function isQuoteHeader(lines: string[], index: number): boolean {
  const line = lines[index]!.trim()
  if (/^From:\s/i.test(line)) {
    const next = lines.slice(index + 1, index + 5).join('\n')
    return /^(Sent|Date|To|Subject):\s/im.test(next)
  }
  if (QUOTE_HEADER_PATTERNS.some((pattern) => pattern.test(line))) return true
  if (/^On .{5,200}$/i.test(line) && !/wrote:\s*$/i.test(line)) {
    const joined = `${line} ${(lines[index + 1] ?? '').trim()}`
    return /^On .{5,300}wrote:\s*$/i.test(joined)
  }
  return false
}

export function stripQuotedAndSignature(text: string): string {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const kept: string[] = []
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]!
    const trimmed = line.trim()
    if (isQuoteHeader(lines, index)) break
    if (SIGNATURE_PATTERNS.some((pattern) => pattern.test(line.trimEnd()))) break
    if (trimmed.startsWith('>')) continue
    kept.push(line.trimEnd())
  }
  return kept
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

const AUTOMATED_LOCAL_PART =
  /^(no[-_.]?reply|do[-_.]?not[-_.]?reply|donotreply|notifications?|notify|mailer-daemon|postmaster|bounces?|newsletters?|alerts?|receipts?|billing|invoices?|orders?|news|updates|digest|marketing|promo(tions)?)([-+_.].*)?$/i

function header(headers: gmail_v1.Schema$MessagePartHeader[], name: string): string {
  return headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value ?? ''
}

export function automatedSignal(
  headers: gmail_v1.Schema$MessagePartHeader[],
  from: Address,
  labelIds: string[]
): string | null {
  if (header(headers, 'List-Unsubscribe')) return 'List-Unsubscribe header'
  if (header(headers, 'List-Id')) return 'List-Id header'
  const precedence = header(headers, 'Precedence').toLowerCase()
  if (/^(bulk|junk|list)$/.test(precedence)) return `Precedence: ${precedence} header`
  const autoSubmitted = header(headers, 'Auto-Submitted').toLowerCase()
  if (autoSubmitted && autoSubmitted !== 'no') return `Auto-Submitted: ${autoSubmitted} header`
  if (header(headers, 'Feedback-ID') && header(headers, 'X-Mailer') === '') {
    if (labelIds.some((id) => /^CATEGORY_(PROMOTIONS|SOCIAL|UPDATES|FORUMS)$/.test(id))) {
      return 'Feedback-ID header on categorized mail'
    }
  }
  const local = from.email.split('@')[0] ?? ''
  if (AUTOMATED_LOCAL_PART.test(local)) return `automated sender address (${from.email})`
  for (const category of ['CATEGORY_PROMOTIONS', 'CATEGORY_SOCIAL', 'CATEGORY_FORUMS']) {
    if (labelIds.includes(category)) return `Gmail ${category.slice(9).toLowerCase()} category`
  }
  return null
}

export function normalizeMessage(
  msg: gmail_v1.Schema$Message,
  accountEmail: string
): NormalizedMessage {
  const headers = msg.payload?.headers ?? []
  const bodies: MessageBodies = { text: '', html: '', inlineImages: [], attachments: [] }
  if (msg.payload) collectBodies(msg.payload, bodies)
  if (!bodies.text && !bodies.html) bodies.text = decodeBody(msg.payload?.body?.data)
  const raw = bodies.text.trim() ? bodies.text : htmlToText(bodies.html)
  const labelIds = msg.labelIds ?? []
  const from = parseAddressList(header(headers, 'From'))[0] ?? { name: '', email: '' }
  const isFromMe = labelIds.includes('SENT') || from.email === accountEmail.toLowerCase()
  const headerDate = Date.parse(header(headers, 'Date'))
  const internal = Number(msg.internalDate)
  const automatedReason = isFromMe ? null : automatedSignal(headers, from, labelIds)
  return {
    id: msg.id ?? '',
    threadId: msg.threadId ?? '',
    rfcMessageId: header(headers, 'Message-ID'),
    from,
    to: parseAddressList(header(headers, 'To')),
    cc: parseAddressList(header(headers, 'Cc')),
    dateMs: Number.isFinite(internal) && internal > 0 ? internal : headerDate || 0,
    subject: header(headers, 'Subject'),
    bodyText: stripQuotedAndSignature(raw),
    isFromMe,
    isAutomated: automatedReason !== null,
    automatedReason,
    attachments: bodies.attachments.map((attachment) => attachment.filename),
    labelIds
  }
}

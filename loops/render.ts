import type { LoopRow, MessageRow } from './db.ts'
import type { Address } from './normalize.ts'

export interface Me {
  name: string
  email: string
  timeZone: string
}

export function addresses(json: string): Address[] {
  return JSON.parse(json) as Address[]
}

export function formatAddress(address: Address, me: Me): string {
  if (address.email === me.email) return `ME <${me.email}>`
  return address.name ? `${address.name} <${address.email}>` : address.email
}

export function formatDate(ms: number, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(new Date(ms))
  const get = (type: string): string => parts.find((part) => part.type === type)?.value ?? ''
  const hour = get('hour') === '24' ? '00' : get('hour')
  return `${get('weekday')} ${get('year')}-${get('month')}-${get('day')} ${hour}:${get('minute')}`
}

export function isoDay(ms: number, timeZone: string): string {
  return formatDate(ms, timeZone).slice(4, 14)
}

export function renderMessage(message: MessageRow, me: Me, bodyLimit: number): string {
  const from = message.is_from_me
    ? `ME <${me.email}>`
    : formatAddress({ name: message.from_name, email: message.from_email }, me)
  const body =
    message.body_text.length > bodyLimit
      ? `${message.body_text.slice(0, bodyLimit)}\n[truncated]`
      : message.body_text
  const attachments = JSON.parse(message.attachments_json) as string[]
  const lines = [
    `Sent by: ${message.is_from_me ? 'me' : 'someone else'}`,
    `From: ${from}`,
    `To: ${addresses(message.to_json)
      .map((address) => formatAddress(address, me))
      .join(', ')}`
  ]
  const cc = addresses(message.cc_json)
  if (cc.length > 0) lines.push(`Cc: ${cc.map((address) => formatAddress(address, me)).join(', ')}`)
  lines.push(`Date: ${formatDate(message.date_ms, me.timeZone)}`)
  lines.push(`Subject: ${message.subject}`)
  if (attachments.length > 0) lines.push(`Attachments: ${attachments.join(', ')}`)
  if (message.automated_reason) lines.push(`Automated-mail signal: ${message.automated_reason}`)
  lines.push('Body:', '"""', body, '"""')
  return lines.join('\n')
}

export function renderLoop(loop: LoopRow, me: Me, sameThread: boolean): string {
  return JSON.stringify({
    loop_id: `L${loop.id}`,
    direction: loop.direction,
    counterparty: loop.counterparty,
    action: loop.action,
    deadline: loop.deadline,
    opened: isoDay(loop.created_at, me.timeZone),
    same_thread: sameThread,
    evidence: loop.evidence_quote
  })
}

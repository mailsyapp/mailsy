import type { gmail_v1 } from 'googleapis'
import { openDb } from '../db.ts'
import type { Db } from '../db.ts'
import type { LlmProvider, LlmRequest } from '../llm/provider.ts'
import { normalizeMessage } from '../normalize.ts'
import type { Me } from '../render.ts'
import { storeMessage } from '../sync.ts'

export const ME: Me = { name: 'Sam Rivera', email: 'sam@riverastudio.co', timeZone: 'UTC' }

export interface Mail {
  id: string
  thread?: string
  from: string
  to?: string
  cc?: string
  date: string
  subject?: string
  body: string
  headers?: Record<string, string>
  attachments?: string[]
}

export function gmailMessage(mail: Mail): gmail_v1.Schema$Message {
  const mine = mail.from.includes(ME.email)
  return {
    id: mail.id,
    threadId: mail.thread ?? 't1',
    internalDate: String(Date.parse(mail.date)),
    labelIds: mine ? ['SENT'] : ['INBOX'],
    payload: {
      mimeType: 'multipart/mixed',
      headers: [
        { name: 'From', value: mail.from },
        {
          name: 'To',
          value: mail.to ?? (mine ? 'Priya Shah <priya@northwind.io>' : `Sam Rivera <${ME.email}>`)
        },
        { name: 'Cc', value: mail.cc ?? '' },
        { name: 'Subject', value: mail.subject ?? 'Quote' },
        ...Object.entries(mail.headers ?? {}).map(([name, value]) => ({ name, value }))
      ],
      parts: [
        { mimeType: 'text/plain', body: { data: Buffer.from(mail.body).toString('base64url') } },
        ...(mail.attachments ?? []).map((filename) => ({
          mimeType: 'application/pdf',
          filename,
          body: { attachmentId: 'a1', size: 10 }
        }))
      ]
    }
  }
}

export function seededDb(mails: Mail[]): Db {
  const db = openDb(':memory:')
  db.prepare('INSERT INTO sync_state (id, account_email, my_name) VALUES (1, ?, ?)').run(
    ME.email,
    ME.name
  )
  for (const mail of mails)
    storeMessage(db, normalizeMessage(gmailMessage(mail), ME.email), ME.email)
  return db
}

// A model stand-in: answers by a phrase found in the NEW message, and records every request.
export function scriptedLlm(
  script: Record<string, unknown>
): LlmProvider & { requests: LlmRequest[] } {
  const requests: LlmRequest[] = []
  return {
    model: 'scripted',
    requests,
    async complete(request) {
      requests.push(request)
      const fresh = request.user.split('EARLIER IN THIS THREAD')[0]!
      const id = Object.keys(script).find((key) => fresh.includes(key))
      return JSON.stringify(id ? script[id] : { is_automated: false, operations: [] })
    }
  }
}

export const PRIYA = 'Priya Shah <priya@northwind.io>'
export const SAM = `Sam Rivera <${ME.email}>`

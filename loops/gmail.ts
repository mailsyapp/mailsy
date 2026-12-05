import { google } from 'googleapis'
import type { gmail_v1 } from 'googleapis'
import type { OAuth2Client } from 'google-auth-library'

export interface GmailReader {
  getProfile(): Promise<{ emailAddress: string; historyId: string }>
  listMessageIds(query: string): Promise<string[]>
  getMessage(id: string): Promise<gmail_v1.Schema$Message | null>
  listAddedMessageIds(
    startHistoryId: string
  ): Promise<{ ids: string[]; historyId: string | null } | 'expired'>
}

function statusOf(error: unknown): number | undefined {
  const candidate = error as { code?: unknown; status?: unknown; response?: { status?: unknown } }
  for (const value of [candidate?.code, candidate?.status, candidate?.response?.status]) {
    if (typeof value === 'number') return value
    if (typeof value === 'string' && /^\d+$/.test(value)) return Number(value)
  }
  return undefined
}

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn()
    } catch (error) {
      const status = statusOf(error)
      const retryable = status === 429 || status === 403 || (status !== undefined && status >= 500)
      const quota = /quota|rate.?limit|backend/i.test(error instanceof Error ? error.message : '')
      if (attempt >= 4 || !retryable || (status === 403 && !quota)) throw error
      await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt))
    }
  }
}

export function createGmailReader(auth: OAuth2Client): GmailReader {
  const gmail = google.gmail({ version: 'v1', auth })
  return {
    async getProfile() {
      const profile = await withRetry(() => gmail.users.getProfile({ userId: 'me' }))
      const emailAddress = profile.data.emailAddress
      const historyId = profile.data.historyId
      if (!emailAddress || !historyId)
        throw new Error('Gmail profile is missing address or history ID')
      return { emailAddress, historyId: String(historyId) }
    },
    async listMessageIds(query) {
      const ids: string[] = []
      for (let pageToken: string | undefined; ;) {
        const page = await withRetry(() =>
          gmail.users.messages.list({
            userId: 'me',
            q: query,
            maxResults: 500,
            ...(pageToken ? { pageToken } : {})
          })
        )
        for (const message of page.data.messages ?? []) if (message.id) ids.push(message.id)
        pageToken = page.data.nextPageToken ?? undefined
        if (!pageToken) return ids
      }
    },
    async getMessage(id) {
      try {
        const message = await withRetry(() =>
          gmail.users.messages.get({ userId: 'me', id, format: 'full' })
        )
        return message.data
      } catch (error) {
        if (statusOf(error) === 404) return null
        throw error
      }
    },
    async listAddedMessageIds(startHistoryId) {
      const ids = new Set<string>()
      let historyId: string | null = null
      try {
        for (let pageToken: string | undefined; ;) {
          const page = await withRetry(() =>
            gmail.users.history.list({
              userId: 'me',
              startHistoryId,
              maxResults: 500,
              historyTypes: ['messageAdded'],
              ...(pageToken ? { pageToken } : {})
            })
          )
          for (const record of page.data.history ?? []) {
            for (const entry of record.messagesAdded ?? []) {
              if (entry.message?.id) ids.add(entry.message.id)
            }
          }
          if (page.data.historyId != null) historyId = String(page.data.historyId)
          pageToken = page.data.nextPageToken ?? undefined
          if (!pageToken) return { ids: [...ids], historyId }
        }
      } catch (error) {
        if (statusOf(error) === 404) return 'expired'
        throw error
      }
    }
  }
}

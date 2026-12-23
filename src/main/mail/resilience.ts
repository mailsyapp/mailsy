import { getMailSession, invalidateStoredGrant, isSignedIn } from '../auth'
import { SESSION_EXPIRED_ERROR } from '../../shared/types'
import { logQuotaCall, type QuotaCall } from '../quotaLog'

export const DETAIL_CONCURRENCY = 5
const QUOTA_UNITS_PER_SECOND = 200
const QUOTA_MAX_RETRIES = 2

class TokenBucket {
  private tokens = QUOTA_UNITS_PER_SECOND
  private last = Date.now()
  private queue: Array<{ cost: number; resolve: () => void }> = []
  private timer: NodeJS.Timeout | null = null

  acquire(cost: number): Promise<void> {
    const need = Math.min(Math.max(1, cost), QUOTA_UNITS_PER_SECOND)
    return new Promise((resolve) => {
      this.queue.push({ cost: need, resolve })
      this.pump()
    })
  }

  private pump(): void {
    if (this.timer) return
    const now = Date.now()
    this.tokens = Math.min(
      QUOTA_UNITS_PER_SECOND,
      this.tokens + ((now - this.last) * QUOTA_UNITS_PER_SECOND) / 1000
    )
    this.last = now
    while (this.queue.length > 0 && this.tokens >= this.queue[0]!.cost) {
      const next = this.queue.shift()!
      this.tokens -= next.cost
      next.resolve()
    }
    if (this.queue.length === 0) return
    const wait = Math.max(
      1,
      Math.ceil(((this.queue[0]!.cost - this.tokens) * 1000) / QUOTA_UNITS_PER_SECOND)
    )
    this.timer = setTimeout(() => {
      this.timer = null
      this.pump()
    }, wait)
    this.timer.unref?.()
  }
}

const quotaLimiter = new TokenBucket()

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
function isQuotaError(e: unknown): boolean {
  const message = e instanceof Error ? e.message : String(e)
  return /quota|rate.?limit|429|userRateLimitExceeded/i.test(message)
}
function retryAfterMs(e: unknown): number | null {
  const headers = (
    e as {
      response?: {
        headers?: Record<string, unknown> & { get?: (name: string) => string | null }
      }
    }
  )?.response?.headers
  const raw = headers?.get?.('retry-after') ?? headers?.['retry-after']
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.max(0, raw * 1000)
  if (typeof raw === 'string') {
    const seconds = Number(raw)
    if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000)
    const at = Date.parse(raw)
    if (Number.isFinite(at)) return Math.max(0, at - Date.now())
  }
  return null
}
export function isNotFoundError(e: unknown): boolean {
  const code = (
    e as {
      code?: unknown
    }
  )?.code
  if (code === 404) return true
  const message = e instanceof Error ? e.message : String(e)
  return /404|notfound|requested entity was not found/i.test(message)
}
export function rethrowDeadGrant(e: unknown): void {
  if (!isInvalidGrant(e)) return
  invalidateStoredGrant()
  throw new Error(SESSION_EXPIRED_ERROR)
}
export async function withQuotaRetry<T>(
  fn: () => Promise<T>,
  session = getMailSession(),
  call: QuotaCall = { method: 'gmail', cost: 1, site: 'unknown' }
): Promise<T> {
  function assertCurrentSession(): void {
    if (getMailSession() !== session) {
      throw new Error(isSignedIn() ? 'Mail account changed' : 'Not signed in yet')
    }
  }
  let attempt = 0
  for (;;) {
    assertCurrentSession()
    await quotaLimiter.acquire(call.cost)
    logQuotaCall(call)
    try {
      return await fn()
    } catch (e) {
      assertCurrentSession()
      rethrowDeadGrant(e)
      if (!isQuotaError(e) || attempt >= QUOTA_MAX_RETRIES) throw e
      await sleep(retryAfterMs(e) ?? 1000)
      attempt++
    }
  }
}
export function isInvalidGrant(e: unknown): boolean {
  const responseError = (
    e as {
      response?: {
        data?: {
          error?: string
        }
      }
    }
  )?.response?.data?.error
  if (responseError === 'invalid_grant') return true
  return e instanceof Error && /invalid_grant/.test(e.message)
}
export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length)
  const errors: unknown[] = []
  let next = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++
      try {
        results[i] = await fn(items[i]!)
      } catch (e) {
        errors.push(e)
      }
    }
  })
  await Promise.all(workers)
  if (errors.length > 0) throw errors[0]
  return results
}

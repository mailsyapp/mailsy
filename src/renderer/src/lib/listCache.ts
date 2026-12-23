export const LIST_CACHE_TTL_MS = 60_000

export function cacheNow(): number {
  return Date.now()
}

export function isListCacheFresh(at: number, now = cacheNow()): boolean {
  return now - at < LIST_CACHE_TTL_MS
}

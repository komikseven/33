// ─────────────────────────────────────────────────────────────────────────────
// lib/redis.ts — Simple in-memory cache (Next.js server-side)
// Tidak memerlukan Redis eksternal — pakai Map sebagai cache in-process.
// Untuk production dengan banyak instance, bisa di-upgrade ke Upstash Redis.
// ─────────────────────────────────────────────────────────────────────────────

// TTL constants (dalam detik)
export const TTL = {
  series: 3600,        // 1 jam — data series jarang berubah
  seriesDetail: 3600,  // 1 jam — scrape detail series
  genres: 7200,        // 2 jam — list genre sangat stabil
  chapters: 300,       // 5 menit — chapter terbaru sering update
} as const

// ─── In-memory cache ──────────────────────────────────────────────────────────

interface CacheEntry<T> {
  value: T
  expiresAt: number
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const store = new Map<string, CacheEntry<any>>()

/**
 * Wrap fn dengan simple cache.
 * @param key   Cache key unik
 * @param ttl   TTL dalam detik
 * @param fn    Fungsi async yang akan di-cache
 */
export async function cached<T>(
  key: string,
  ttl: number,
  fn: () => Promise<T>,
): Promise<T> {
  const now = Date.now()
  const entry = store.get(key) as CacheEntry<T> | undefined

  if (entry && entry.expiresAt > now) {
    return entry.value
  }

  const value = await fn()
  store.set(key, { value, expiresAt: now + ttl * 1000 })
  return value
}

/**
 * Hapus satu entry dari cache
 */
export function invalidate(key: string): void {
  store.delete(key)
}

/**
 * Kosongkan seluruh cache
 */
export function clearCache(): void {
  store.clear()
}

const WINDOW_MS = 60_000
const MAX_REQUESTS = 20

type Window = { count: number; resetAt: number }

// Per process and lost on restart, which is fine for a single local instance.
const windows = new Map<string, Window>()

/** Returns 0 when the request is allowed, otherwise the seconds to wait. */
export function checkRateLimit(key: string, now = Date.now()): number {
  for (const [other, window] of windows) {
    if (window.resetAt <= now) windows.delete(other)
  }

  const window = windows.get(key)
  if (!window) {
    windows.set(key, { count: 1, resetAt: now + WINDOW_MS })
    return 0
  }
  if (window.count >= MAX_REQUESTS) return Math.ceil((window.resetAt - now) / 1000)
  window.count++
  return 0
}

/**
 * The last X-Forwarded-For entry is the one added by the hop closest to us; earlier
 * entries are supplied by the client and can be forged.
 */
export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown"
}

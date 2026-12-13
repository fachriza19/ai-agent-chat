import { z } from "zod"

/**
 * Finds pictures on Wikimedia Commons, whose files are all free-licensed. The browser never
 * talks to Commons: the tool hands out opaque ids and /api/image serves the pixels from here.
 */

const COMMONS_API = "https://commons.wikimedia.org/w/api.php"
const THUMB_HOST = "upload.wikimedia.org"
const THUMB_WIDTH = 800
const MAX_BYTES = 2 * 1024 * 1024
// Long enough to read a chat answer and its images, short enough to forget stale ids.
const TTL_MS = 60 * 60 * 1000

type Target = { thumb: string; page: string; expiresAt: number }

const targets = new Map<string, Target>()

function remember(target: Omit<Target, "expiresAt">) {
  const id = crypto.randomUUID()
  // Cheap pruning: one pass on insert keeps the map near its live size.
  const now = Date.now()
  for (const [other, entry] of targets) {
    if (entry.expiresAt <= now) targets.delete(other)
  }
  targets.set(id, { ...target, expiresAt: now + TTL_MS })
  return id
}

/** The image bytes' origin for an id, or null when the id is unknown, malformed or expired. */
export function imageTarget(id: string): Target | null {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const target = targets.get(id)
  if (!target || target.expiresAt <= Date.now()) {
    targets.delete(id)
    return null
  }
  return target
}

type CommonsImage = {
  title: string
  descriptionurl: string
  thumburl?: string
  imageinfo?: { thumburl?: string; extmetadata?: { Artist?: { value?: string }; LicenseShortName?: { value?: string } } }[]
}

function plain(html: string | undefined) {
  return html?.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim() || ""
}

async function searchCommons(query: string, signal: AbortSignal, fetcher: typeof fetch): Promise<CommonsImage[]> {
  const url = new URL(COMMONS_API)
  url.search = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "search",
    gsrsearch: `filetype:bitmap ${query}`,
    gsrnamespace: "6",
    gsrlimit: "4",
    prop: "imageinfo",
    iiprop: "url|extmetadata",
    iiurlwidth: String(THUMB_WIDTH),
  }).toString()
  const response = await fetcher(url, {
    signal,
    headers: { "User-Agent": "ai-agent-chat/1.0 (personal chat app)" },
  })
  if (!response.ok) throw new Error(`Commons API ${response.status}`)
  const data = (await response.json()) as { query?: { pages?: Record<string, CommonsImage> } }
  return Object.values(data.query?.pages ?? {}).filter((page) => page.thumburl ?? page.imageinfo?.[0]?.thumburl)
}

export type ImageHit = {
  id: string
  alt: string
  title: string
  page: string
  artist: string
  license: string
}

export async function searchImages(
  query: string,
  signal: AbortSignal,
  fetcher: typeof fetch = fetch
): Promise<ImageHit[]> {
  const pages = await searchCommons(query, signal, fetcher)
  return pages
    .map((page) => {
      const info = page.imageinfo?.[0]
      const thumb = info?.thumburl ?? page.thumburl!
      const title = page.title.replace(/^File:/, "")
      return {
        thumb,
        page: page.descriptionurl,
        alt: title,
        title,
        artist: plain(info?.extmetadata?.Artist?.value) || "Tidak diketahui",
        license: plain(info?.extmetadata?.LicenseShortName?.value) || "Lisensi bebas",
      }
    })
    // The thumb host is checked, not trusted: Commons returns it inside its own response.
    .filter((hit) => {
      try {
        return new URL(hit.thumb).host === THUMB_HOST
      } catch {
        return false
      }
    })
    .map((hit) => ({ ...hit, id: remember({ thumb: hit.thumb, page: hit.page }) }))
}

/**
 * Fetches the thumb bytes for an id. Returns null when the image cannot be served, so the
 * route can answer 404 without explaining server internals.
 */
export async function imageBytes(id: string, signal: AbortSignal, fetcher: typeof fetch = fetch) {
  const target = imageTarget(id)
  if (!target) return null
  const response = await fetcher(target.thumb, {
    signal,
    headers: { "User-Agent": "ai-agent-chat/1.0 (personal chat app)" },
  })
  const type = response.headers.get("content-type")?.split(";")[0].trim() ?? ""
  if (!response.ok || !type.startsWith("image/")) return null
  const reader = response.body?.getReader()
  if (!reader) return null
  const parts: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > MAX_BYTES) {
      void reader.cancel().catch(() => {})
      return null
    }
    parts.push(value)
  }
  // Copied into one plain ArrayBuffer, so the body is a plain Uint8Array for the Response.
  const bytes = new Uint8Array(total)
  let at = 0
  for (const part of parts) {
    bytes.set(part, at)
    at += part.byteLength
  }
  return { bytes, type }
}

export const IMAGE_SEARCH_SCHEMA = z.object({
  query: z.string().min(1).max(300).describe("Kata kunci gambar, misalnya: burung garuda"),
})

/**
 * Hosted extraction APIs that load the page in a real browser on their servers. Used only
 * when reading a page directly fails, and only when the server has a key for one of them.
 * The URL is sent to that service, which then fetches it from its own network.
 */

export type ExtractedPage = { title: string; text: string }

export type Extractor = {
  name: string
  extract: (url: string, signal: AbortSignal) => Promise<ExtractedPage>
}

type Fetch = typeof fetch

/** Server-side timeout we ask each API for, kept under our own abort so they answer first. */
const API_TIMEOUT_MS = 11_000

/** The first readable reason in an API's error body, cut short. Never includes the key. */
export function errorReason(body: unknown): string {
  const seen = new Set<unknown>()
  const find = (value: unknown, depth: number): string => {
    if (typeof value === "string") return value
    if (!value || typeof value !== "object" || depth > 4 || seen.has(value)) return ""
    seen.add(value)
    const record = value as Record<string, unknown>
    for (const key of ["error", "message", "detail", "tag", "failed_results", "statuses"]) {
      if (key in record) {
        const found = find(record[key], depth + 1)
        if (found) return found
      }
    }
    if (Array.isArray(value)) for (const item of value) {
      const found = find(item, depth + 1)
      if (found) return found
    }
    return ""
  }
  return find(body, 0).replace(/\s+/g, " ").trim().slice(0, 160)
}

async function postJson(
  fetcher: Fetch,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  signal: AbortSignal
) {
  const response = await fetcher(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal,
  })
  if (!response.ok) {
    const reason = errorReason(await response.json().catch(() => null))
    throw new Error(reason ? `HTTP ${response.status}: ${reason}` : `HTTP ${response.status}`)
  }
  return (await response.json()) as unknown
}

/** Images and link targets only cost context: an 8,000-character budget can go on URLs alone. */
export function tidyMarkdown(markdown: string): string {
  return markdown
    .replace(/!\[[^\]\n]*\]\([^)\n]*\)/g, "")
    .replace(/\[([^\]\n]*)\]\([^)\n]*\)/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

export function firecrawl(key: string, fetcher: Fetch = fetch): Extractor {
  return {
    name: "Firecrawl",
    async extract(url, signal) {
      const json = (await postJson(fetcher, "https://api.firecrawl.dev/v2/scrape", { authorization: `Bearer ${key}` }, {
        url,
        formats: ["markdown"],
        onlyMainContent: true,
        timeout: API_TIMEOUT_MS,
      }, signal)) as {
        success?: boolean
        error?: string
        data?: { markdown?: string; metadata?: { title?: unknown; statusCode?: number } }
      }
      if (!json.success || !json.data) throw new Error(json.error || "tidak ada hasil")
      // success only means the API call worked; the page's own status is separate.
      const status = json.data.metadata?.statusCode
      if (status && !(status >= 200 && status < 300) && status !== 304) {
        throw new Error(`halaman membalas HTTP ${status}`)
      }
      const title = json.data.metadata?.title
      return {
        title: typeof title === "string" ? title : Array.isArray(title) ? String(title[0] ?? "") : "",
        text: tidyMarkdown(json.data.markdown ?? ""),
      }
    },
  }
}

export function tavily(key: string, fetcher: Fetch = fetch): Extractor {
  return {
    name: "Tavily",
    async extract(url, signal) {
      const json = (await postJson(fetcher, "https://api.tavily.com/extract", { authorization: `Bearer ${key}` }, {
        urls: [url],
        // Slower than basic, but it renders JavaScript and gets past more blocks.
        extract_depth: "advanced",
        format: "markdown",
        timeout: API_TIMEOUT_MS / 1000,
      }, signal)) as {
        results?: { raw_content?: string }[]
        failed_results?: { error?: string }[]
      }
      const result = json.results?.[0]
      if (!result) throw new Error(json.failed_results?.[0]?.error || "tidak ada hasil")
      const text = tidyMarkdown(result.raw_content ?? "")
      // Tavily returns no title; the first heading is usually it.
      const title = /^#{1,2} +(.+)$/m.exec(text)?.[1]?.trim() ?? ""
      return { title, text }
    },
  }
}

export function exa(key: string, fetcher: Fetch = fetch): Extractor {
  return {
    name: "Exa",
    async extract(url, signal) {
      const json = (await postJson(fetcher, "https://api.exa.ai/contents", { "x-api-key": key }, {
        urls: [url],
        text: { maxCharacters: 20_000 },
        // Exa serves its cached copy when it has one and crawls live otherwise.
        livecrawlTimeout: API_TIMEOUT_MS,
      }, signal)) as {
        results?: { title?: string; text?: string }[]
        statuses?: { status?: string; error?: { tag?: string; httpStatusCode?: number } }[]
      }
      const status = json.statuses?.[0]
      const result = json.results?.[0]
      if (status?.status === "error" || !result) {
        const { tag, httpStatusCode } = status?.error ?? {}
        throw new Error([tag, httpStatusCode && `HTTP ${httpStatusCode}`].filter(Boolean).join(", ") || "tidak ada hasil")
      }
      return { title: result.title ?? "", text: tidyMarkdown(result.text ?? "") }
    },
  }
}

/** Tried in this order. Firecrawl reports the page's own HTTP status; Exa is the last resort. */
export function configuredExtractors(env: Record<string, string | undefined> = process.env): Extractor[] {
  const extractors: Extractor[] = []
  if (env.FIRECRAWL_API_KEY) extractors.push(firecrawl(env.FIRECRAWL_API_KEY))
  if (env.TAVILY_API_KEY) extractors.push(tavily(env.TAVILY_API_KEY))
  if (env.EXA_API_KEY) extractors.push(exa(env.EXA_API_KEY))
  return extractors
}

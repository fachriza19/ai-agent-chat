/**
 * Web search through hosted search APIs. Tavily leads general and news searches, Exa leads
 * research; each is the other's fallback when it fails, runs out of quota or finds nothing.
 * The query is sent to that service.
 */

export type SearchMode = "general" | "news" | "research"
export type Recency = "day" | "week" | "month" | "year"

export type SearchQuery = {
  query: string
  mode: SearchMode
  recency?: Recency
  maxResults?: number
  /** Hostnames to search within, like the site: operator. */
  domains?: string[]
}
export type SearchResult = { title: string; url: string; content: string; published?: string }

export type SearchProvider = {
  name: string
  search: (query: SearchQuery & { maxResults: number }, signal: AbortSignal) => Promise<SearchResult[]>
}

export type SearchOutcome = { provider: string; query: string; results: SearchResult[] }

type Fetch = typeof fetch

const TIMEOUT_MS = 12_000
/** Per result, so ten results stay near 12,000 characters of context. */
const MAX_CONTENT_CHARS = 1_200
const NEWS_MAX_AGE_HOURS = 24

export class SearchApiError extends Error {
  readonly status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

function statusMessage(name: string, status: number): string {
  if (status === 401 || status === 403) return `API key ${name} salah atau tidak berlaku (HTTP ${status})`
  if (status === 402 || status === 432 || status === 433) return `Kuota ${name} habis (HTTP ${status})`
  if (status === 429) return `${name} membatasi jumlah permintaan (HTTP 429)`
  if (status >= 500) return `${name} sedang bermasalah (HTTP ${status})`
  return `${name} menolak permintaan (HTTP ${status})`
}

async function postJson(
  fetcher: Fetch, name: string, url: string, headers: Record<string, string>, body: unknown, signal: AbortSignal
): Promise<unknown> {
  const response = await fetcher(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
  })
  // The body is left out: it can be long and says nothing the status does not.
  if (!response.ok) throw new SearchApiError(statusMessage(name, response.status), response.status)
  return response.json()
}

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "")
const day = (value: unknown): string | undefined => text(value).slice(0, 10) || undefined

export function tavily(key: string, fetcher: Fetch = fetch): SearchProvider {
  return {
    name: "Tavily",
    async search({ query, mode, recency, maxResults, domains }, signal) {
      const json = (await postJson(fetcher, "Tavily", "https://api.tavily.com/search", {
        authorization: `Bearer ${key}`,
      }, {
        query,
        topic: mode === "news" ? "news" : "general",
        // "advanced" costs two credits; the snippets of "basic" are enough to pick pages.
        search_depth: "basic",
        max_results: maxResults,
        ...(recency && { time_range: recency }),
        ...(domains?.length && { include_domains: domains }),
        include_answer: false,
        include_raw_content: false,
      }, signal)) as { results?: Record<string, unknown>[] }

      return (json.results ?? []).flatMap((item): SearchResult[] => {
        const url = text(item.url)
        if (!url) return []
        const published = day(item.published_date)
        return [{ title: text(item.title) || url, url, content: text(item.content), ...(published && { published }) }]
      })
    },
  }
}

function since(recency: Recency, now: Date): string {
  const start = new Date(now)
  if (recency === "day") start.setUTCDate(start.getUTCDate() - 1)
  if (recency === "week") start.setUTCDate(start.getUTCDate() - 7)
  if (recency === "month") start.setUTCMonth(start.getUTCMonth() - 1)
  if (recency === "year") start.setUTCFullYear(start.getUTCFullYear() - 1)
  return start.toISOString()
}

export function exa(key: string, fetcher: Fetch = fetch, now: () => Date = () => new Date()): SearchProvider {
  return {
    name: "Exa",
    async search({ query, mode, recency, maxResults, domains }, signal) {
      const json = (await postJson(fetcher, "Exa", "https://api.exa.ai/search", { "x-api-key": key }, {
        query,
        type: "auto",
        numResults: maxResults,
        ...(recency && { startPublishedDate: since(recency, now()) }),
        ...(domains?.length && { includeDomains: domains }),
        // "publication" is left out of research: it returns scholarly papers only, not docs or blogs.
        ...(mode === "news" && { category: "news" }),
        contents: {
          // Highlights are the passages that match the query; the text is a fallback for pages without them.
          highlights: true,
          text: { maxCharacters: MAX_CONTENT_CHARS },
          // News goes stale fast, so a cached copy older than a day is crawled again.
          ...(mode === "news" && { maxAgeHours: NEWS_MAX_AGE_HOURS }),
        },
      }, signal)) as { results?: Record<string, unknown>[] }

      return (json.results ?? []).flatMap((item): SearchResult[] => {
        const url = text(item.url)
        if (!url) return []
        const highlights = Array.isArray(item.highlights) ? item.highlights.map(text).filter(Boolean) : []
        const published = day(item.publishedDate)
        return [{
          title: text(item.title) || url,
          url,
          content: highlights.join(" … ") || text(item.text),
          ...(published && { published }),
        }]
      })
    },
  }
}

/** Tavily first in the list; `providerOrder` decides who leads each search. */
export function configuredSearchProviders(env: Record<string, string | undefined> = process.env): SearchProvider[] {
  const providers: SearchProvider[] = []
  if (env.TAVILY_API_KEY) providers.push(tavily(env.TAVILY_API_KEY))
  if (env.EXA_API_KEY) providers.push(exa(env.EXA_API_KEY))
  return providers
}

/** Exa's semantic search suits research; Tavily's news topic and snippets suit the rest. */
export function providerOrder(providers: SearchProvider[], mode: SearchMode): SearchProvider[] {
  const lead = mode === "research" ? "Exa" : "Tavily"
  return [...providers].sort((a, b) => Number(b.name === lead) - Number(a.name === lead))
}

function trim(result: SearchResult): SearchResult {
  const content = result.content.length > MAX_CONTENT_CHARS
    ? `${result.content.slice(0, MAX_CONTENT_CHARS)}…`
    : result.content
  return { ...result, content }
}

export async function webSearch(
  query: SearchQuery,
  signal: AbortSignal,
  providers: SearchProvider[] = configuredSearchProviders()
): Promise<SearchOutcome> {
  if (providers.length === 0) {
    throw new Error("Pencarian web belum diatur di server: isi TAVILY_API_KEY atau EXA_API_KEY")
  }

  const failures: string[] = []
  let empty: SearchOutcome | undefined
  for (const provider of providerOrder(providers, query.mode)) {
    try {
      const maxResults = query.maxResults ?? (provider.name === "Tavily" ? 10 : 5)
      const results = await provider.search({ ...query, maxResults }, signal)
      const outcome = { provider: provider.name, query: query.query, results: results.slice(0, maxResults).map(trim) }
      if (outcome.results.length > 0) return outcome
      empty ??= outcome
    } catch (error) {
      if (signal.aborted) throw error
      const reason = error instanceof Error && error.name === "TimeoutError"
        ? "tidak menjawab dalam 12 detik"
        : error instanceof Error ? error.message : "gagal"
      failures.push(`${provider.name}: ${reason}`)
    }
  }
  if (empty) return empty
  throw new Error(`Pencarian gagal. ${failures.join("; ")}`)
}

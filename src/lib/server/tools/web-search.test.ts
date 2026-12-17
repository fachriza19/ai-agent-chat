import assert from "node:assert/strict"
import { test } from "node:test"

import {
  configuredSearchProviders, exa, providerOrder, SearchApiError, tavily, webSearch,
  type SearchProvider, type SearchResult,
} from "./web-search.ts"

const signal = new AbortController().signal

type Call = { url: string; init: RequestInit }

function recorder(body: unknown, status = 200) {
  const calls: Call[] = []
  const fetcher: typeof fetch = async (url, init) => {
    calls.push({ url: String(url), init: init ?? {} })
    return new Response(JSON.stringify(body), { status })
  }
  return { calls, fetcher, sent: () => JSON.parse(String(calls[0].init.body)) }
}

const result = (n: number): SearchResult => ({ title: `Judul ${n}`, url: `https://example.com/${n}`, content: "isi" })

const provider = (name: string, outcome: SearchResult[] | Error, seen?: string[]): SearchProvider => ({
  name,
  search: async () => {
    seen?.push(name)
    if (outcome instanceof Error) throw outcome
    return outcome
  },
})

test("tavily: sends the topic, time range and key, and parses results", async () => {
  const { calls, fetcher, sent } = recorder({
    results: [{ title: "Berita", url: "https://news.example/a", content: "Ringkasan", published_date: "2026-12-12" }],
  })
  const results = await tavily("t-key", fetcher).search(
    { query: "banjir jakarta", mode: "news", recency: "week", maxResults: 3 }, signal
  )
  assert.equal(calls[0].url, "https://api.tavily.com/search")
  assert.equal(new Headers(calls[0].init.headers).get("authorization"), "Bearer t-key")
  assert.deepEqual(sent(), {
    query: "banjir jakarta", topic: "news", search_depth: "basic", max_results: 3, time_range: "week",
    include_answer: false, include_raw_content: false,
  })
  assert.deepEqual(results, [
    { title: "Berita", url: "https://news.example/a", content: "Ringkasan", published: "2026-12-12" },
  ])
})

test("exa: sends highlights, text and a start date, and parses results", async () => {
  const { calls, fetcher, sent } = recorder({
    results: [
      { title: "Paper", url: "https://arxiv.org/abs/1", publishedDate: "2026-01-02T00:00:00.000Z",
        highlights: ["Poin satu.", "Poin dua."], text: "Teks lengkap" },
      { title: null, url: "https://example.com/x", text: "Hanya teks" },
    ],
  })
  const now = new Date("2026-12-12T00:00:00Z")
  const results = await exa("e-key", fetcher, () => now).search(
    { query: "retrieval augmented generation", mode: "research", recency: "month", maxResults: 5 }, signal
  )
  assert.equal(calls[0].url, "https://api.exa.ai/search")
  assert.equal(new Headers(calls[0].init.headers).get("x-api-key"), "e-key")
  const body = sent()
  assert.equal(body.numResults, 5)
  assert.equal(body.type, "auto")
  assert.equal(body.startPublishedDate, "2026-11-12T00:00:00.000Z")
  assert.ok(body.contents.highlights && body.contents.text.maxCharacters > 0)
  assert.deepEqual(results, [
    { title: "Paper", url: "https://arxiv.org/abs/1", content: "Poin satu. … Poin dua.", published: "2026-01-02" },
    { title: "https://example.com/x", url: "https://example.com/x", content: "Hanya teks" },
  ])
})

test("tavily: limits results to the given domains", async () => {
  const { fetcher, sent } = recorder({ results: [] })
  await tavily("k", fetcher).search(
    { query: "bi rate", mode: "general", maxResults: 5, domains: ["bi.go.id"] }, signal
  )
  assert.deepEqual(sent().include_domains, ["bi.go.id"])
})

test("exa: news uses the news category and fresh pages; research and general use neither", async () => {
  const news = recorder({ results: [] })
  await exa("k", news.fetcher).search(
    { query: "x", mode: "news", maxResults: 5, domains: ["kompas.com"] }, signal
  )
  assert.equal(news.sent().category, "news")
  assert.equal(news.sent().contents.maxAgeHours, 24)
  assert.deepEqual(news.sent().includeDomains, ["kompas.com"])

  for (const mode of ["research", "general"] as const) {
    const other = recorder({ results: [] })
    await exa("k", other.fetcher).search({ query: "x", mode, maxResults: 5 }, signal)
    assert.equal(other.sent().category, undefined, mode)
    assert.equal(other.sent().contents.maxAgeHours, undefined, mode)
    assert.equal(other.sent().includeDomains, undefined, mode)
  }
})

test("search APIs: HTTP errors become clear messages with the status", async () => {
  const cases: [number, RegExp][] = [
    [401, /API key Tavily/], [429, /membatasi/], [432, /Kuota Tavily habis/], [500, /HTTP 500/],
  ]
  for (const [status, message] of cases) {
    const error = await tavily("k", recorder({}, status).fetcher)
      .search({ query: "x", mode: "general", maxResults: 5 }, signal)
      .catch((caught: unknown) => caught)
    assert.ok(error instanceof SearchApiError, String(status))
    assert.equal(error.status, status)
    assert.match(error.message, message)
  }
  await assert.rejects(
    exa("k", recorder({}, 402).fetcher).search({ query: "x", mode: "general", maxResults: 5 }, signal),
    /Kuota Exa habis/
  )
})

test("providerOrder: Exa leads research, Tavily leads the rest, and only configured ones count", () => {
  const both = [provider("Tavily", []), provider("Exa", [])]
  assert.deepEqual(providerOrder(both, "research").map((p) => p.name), ["Exa", "Tavily"])
  assert.deepEqual(providerOrder(both, "news").map((p) => p.name), ["Tavily", "Exa"])
  assert.deepEqual(providerOrder(both, "general").map((p) => p.name), ["Tavily", "Exa"])
  assert.deepEqual(providerOrder([provider("Exa", [])], "news").map((p) => p.name), ["Exa"])
})

test("configuredSearchProviders: follows the keys that are set", () => {
  assert.deepEqual(configuredSearchProviders({}).map((p) => p.name), [])
  assert.deepEqual(configuredSearchProviders({ EXA_API_KEY: "e" }).map((p) => p.name), ["Exa"])
  assert.deepEqual(
    configuredSearchProviders({ TAVILY_API_KEY: "t", EXA_API_KEY: "e" }).map((p) => p.name),
    ["Tavily", "Exa"]
  )
})

test("webSearch: defaults to 10 for both Exa and Tavily even on fallback", async () => {
  const research = recorder({ results: [] })
  const fallback = recorder({ results: Array.from({ length: 12 }, (_, i) => result(i)) })
  const found = await webSearch({ query: "x", mode: "research" }, signal, [
    exa("k", research.fetcher), tavily("k", fallback.fetcher),
  ])
  assert.equal(research.sent().numResults, 10)
  assert.equal(fallback.sent().max_results, 10)
  assert.equal(found.results.length, 10)
})

test("webSearch: uses the first provider that answers", async () => {
  const seen: string[] = []
  const found = await webSearch({ query: "x", mode: "general", maxResults: 5 }, signal, [
    provider("Tavily", [result(1)], seen), provider("Exa", [result(2)], seen),
  ])
  assert.equal(found.provider, "Tavily")
  assert.deepEqual(seen, ["Tavily"])
})

test("webSearch: falls back when the first fails or finds nothing", async () => {
  const quota = await webSearch({ query: "x", mode: "general", maxResults: 5 }, signal, [
    provider("Tavily", new SearchApiError("Kuota Tavily habis", 432)), provider("Exa", [result(2)]),
  ])
  assert.equal(quota.provider, "Exa")

  const empty = await webSearch({ query: "x", mode: "research", maxResults: 5 }, signal, [
    provider("Tavily", [result(1)]), provider("Exa", []),
  ])
  assert.equal(empty.provider, "Tavily")

  const none = await webSearch({ query: "x", mode: "general", maxResults: 5 }, signal, [provider("Tavily", [])])
  assert.deepEqual(none.results, [])
})

test("webSearch: trims results and reports every failure", async () => {
  const long = { ...result(1), content: "a".repeat(5_000) }
  const found = await webSearch({ query: "x", mode: "general", maxResults: 2 }, signal, [
    provider("Tavily", [long, result(2), result(3)]),
  ])
  assert.equal(found.results.length, 2)
  assert.ok(found.results[0].content.length <= 1_201)

  await assert.rejects(
    webSearch({ query: "x", mode: "general", maxResults: 5 }, signal, [
      provider("Tavily", new SearchApiError("Kuota Tavily habis", 432)),
      provider("Exa", new Error("fetch failed")),
    ]),
    /Tavily: Kuota Tavily habis.*Exa: fetch failed/
  )
  await assert.rejects(
    webSearch({ query: "x", mode: "general", maxResults: 5 }, signal, []),
    /TAVILY_API_KEY atau EXA_API_KEY/
  )
})

test("webSearch: stops on abort instead of trying the next provider", async () => {
  const controller = new AbortController()
  const seen: string[] = []
  const aborting: SearchProvider = {
    name: "Tavily",
    search: async () => {
      controller.abort()
      throw new DOMException("aborted", "AbortError")
    },
  }
  await assert.rejects(
    webSearch({ query: "x", mode: "general", maxResults: 5 }, controller.signal, [aborting, provider("Exa", [], seen)])
  )
  assert.deepEqual(seen, [])
})

import assert from "node:assert/strict"
import { test } from "node:test"

import { calculate } from "./calculate.ts"
import { getCurrentTime } from "./current-time.ts"
import { configuredExtractors, errorReason, exa, firecrawl, tavily, type Extractor } from "./extract-api.ts"
import { extractArticle } from "./extract-article.ts"
import {
  fetchUrl, isPublicAddress, looksBlocked, MIN_PAGE_CHARS, PageReadError, parsePublicUrl,
  type FetchedPage,
} from "./fetch-url.ts"
import { htmlToText } from "./html-to-text.ts"
import { runTool, toolDefinitions } from "./index.ts"

const signal = new AbortController().signal

test("calculate: precedence, associativity and functions", () => {
  const cases: [string, number][] = [
    ["1 + 2 * 3", 7],
    ["(1 + 2) * 3", 9],
    ["-2^2", -4],
    ["2^3^2", 512],
    ["2 ** -1", 0.5],
    ["10 - 4 - 3", 3],
    ["10 % 4", 2],
    ["0.1 + 0.2", 0.3],
    ["1.5e3 + .5", 1500.5],
    ["sqrt(16) + max(1, 2, 3)", 7],
    ["2 * PI", 6.28318530717959],
    [" 7 ", 7],
  ]
  for (const [expression, expected] of cases) {
    assert.equal(calculate(expression), expected, expression)
  }
})

test("calculate: rejects anything that is not arithmetic", () => {
  for (const expression of [
    "", "1 +", "(1", "1 2", "1 / 0", "sqrt(-1)", "process.exit()", "constructor(1)",
    "__proto__", "sqrt(1, 2)", "1; 2", "9^9^9^9", "(".repeat(400), "-".repeat(400) + "1",
    "1".repeat(501),
  ]) {
    assert.throws(() => calculate(expression), Error, expression)
  }
})

test("getCurrentTime: formats in the requested zone", () => {
  const now = new Date("2026-01-01T18:30:00Z")
  assert.match(getCurrentTime("Asia/Jakarta", now), /Jumat, 0?2 Januari 2026.*01\.30\.00 WIB/)
  assert.throws(() => getCurrentTime("Mars/Olympus", now), /tidak dikenal/)
})

test("isPublicAddress: blocks internal and special ranges", () => {
  for (const address of [
    "127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254",
    "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255", "::1", "::", "fe80::1", "fc00::1",
    "fd12::1", "::ffff:127.0.0.1", "::ffff:8.8.8.8", "64:ff9b::7f00:1", "2002:7f00:1::",
    "2001:db8::1", "ff02::1", "bukan-ip",
  ]) {
    assert.equal(isPublicAddress(address), false, address)
  }
  for (const address of ["8.8.8.8", "172.32.0.1", "1.1.1.1", "2606:4700::1111"]) {
    assert.equal(isPublicAddress(address), true, address)
  }
})

test("parsePublicUrl: rejects disguised local targets and other schemes", () => {
  for (const url of [
    "http://localhost:3000", "http://app.localhost", "http://LOCALHOST.", "http://127.1",
    "http://0x7f000001", "http://2130706433", "http://0177.0.0.1", "http://[::1]/",
    "http://[::ffff:127.0.0.1]/", "http://169.254.169.254/latest/meta-data",
    "file:///etc/passwd", "ftp://example.com", "http://user:pass@example.com", "bukan url",
  ]) {
    assert.throws(() => parsePublicUrl(url), Error, url)
  }
  assert.equal(parsePublicUrl("https://example.com/a").href, "https://example.com/a")
  assert.throws(() => parsePublicUrl("http://10.0.0.1/", new URL("https://example.com")))
})

test("fetchUrl: refuses local addresses before connecting", async () => {
  await assert.rejects(fetchUrl("http://127.0.0.1:1/"), /internal/)
})

test("htmlToText: extracts title and readable text", () => {
  const page = htmlToText(`<!doctype html><html><head><title>Halo &amp; Dunia</title>
    <style>p{color:red}</style><SCRIPT>var a = "<p>bukan teks</p>"</SCRIPT></head>
    <body><nav>Menu</nav><!-- komentar --><h1 data-x="a > b">Judul</h1>
    <p>Satu&nbsp;dua &#233; 1 < 2</p><footer>Kaki</footer></body></html>`)
  assert.equal(page.title, "Halo & Dunia")
  assert.equal(page.text, "Judul\n\nSatu dua é 1 < 2")
})

test("htmlToText: stays fast on hostile input", () => {
  for (const unit of ["<script", "<script>", "<nav>", "<!--", "<", '<a "']) {
    const started = performance.now()
    htmlToText(unit.repeat(Math.floor(2_000_000 / unit.length)))
    assert.ok(performance.now() - started < 2_000, unit)
  }
})

test("runTool: reports failures instead of throwing", async () => {
  assert.equal((await runTool("nope", "{}", signal)).ok, false)
  assert.equal((await runTool("calculate", "{oops", signal)).ok, false)
  assert.equal((await runTool("calculate", "{}", signal)).ok, false)
  assert.deepEqual(await runTool("calculate", '{"expression":"6*7"}', signal), {
    ok: true, content: "42", summary: "42",
  })
  assert.match((await runTool("get_current_time", "", signal)).content, /Asia\/Jakarta/)
})

test("tool schemas: defaulted parameters stay optional", () => {
  const time = toolDefinitions.find((tool) => tool.function.name === "get_current_time")
  assert.equal(time?.function.parameters?.required, undefined)
})

const paragraph = `<p>${"Isi artikel yang cukup panjang, dengan koma, dan titik. ".repeat(8)}</p>`
const articleHtml = `<!doctype html><html><head><title>Judul Berita</title></head><body>
  <nav><a href="/">Beranda</a><a href="/menu">Menu</a></nav><script>var iklan = 1</script>
  <div class="ads">Iklan sponsor</div><article><h1>Judul</h1>${paragraph}${paragraph}</article>
  <footer>Kaki halaman</footer></body></html>`

test("extractArticle: keeps the article and drops menus, scripts and ads", () => {
  const page = extractArticle(articleHtml)
  assert.equal(page.title, "Judul Berita")
  assert.match(page.text, /^Isi artikel/)
  assert.ok(page.text.includes("\n\n"), "paragraph breaks survive")
  for (const junk of ["Beranda", "iklan", "Iklan sponsor", "Kaki halaman"]) {
    assert.ok(!page.text.includes(junk), junk)
  }
})

test("extractArticle: falls back to the page text when there is no article", () => {
  const page = extractArticle("<title>Daftar</title><ul><li>Satu</li><li>Dua</li></ul>")
  assert.equal(page.title, "Daftar")
  assert.equal(page.text, "Satu\n\nDua")
})

test("extractArticle: stays fast on hostile input", () => {
  for (const unit of ["<div>", "<div><p>a", "<p>a", "<a href=x>b</a>", "<table><tr><td>"]) {
    const started = performance.now()
    extractArticle(unit.repeat(Math.floor(2_000_000 / unit.length)))
    assert.ok(performance.now() - started < 3_000, unit)
  }
  // Just under the tag cap, so it reaches the DOM parser and the depth check.
  for (const html of ["<div>".repeat(39_000) + paragraph, "<section><div>".repeat(19_500)]) {
    const started = performance.now()
    extractArticle(html)
    assert.ok(performance.now() - started < 3_000, html.slice(0, 20))
  }
})

test("looksBlocked: spots bot checks and JavaScript shells only", () => {
  assert.ok(looksBlocked("Just a moment...", ""))
  assert.ok(looksBlocked("Attention Required! | Cloudflare", "x".repeat(5_000)))
  assert.ok(looksBlocked("", "You need to enable JavaScript to run this app."))
  assert.ok(!looksBlocked("Berita", "Cara enable JavaScript di Chrome. " + "x".repeat(3_000)))
  assert.ok(!looksBlocked("Berita hari ini", "Isi berita."))
})

const page = (text: string, via = "langsung"): FetchedPage => ({
  url: "https://example.com/", title: "Judul", text, truncated: false, via,
})
const extractor = (name: string, result: string | Error): Extractor => ({
  name,
  extract: async () => {
    if (result instanceof Error) throw result
    return { title: "Judul", text: result }
  },
})
const long = "a".repeat(MIN_PAGE_CHARS)

test("fetchUrl: returns a good direct read without calling an extraction API", async () => {
  const result = await fetchUrl("https://example.com/", undefined, {
    direct: async () => ({ page: page(long), html: true }),
    extractors: [extractor("Firecrawl", new Error("tidak boleh dipanggil"))],
  })
  assert.equal(result.via, "langsung")
})

test("fetchUrl: falls back in order when the direct read is blocked", async () => {
  const result = await fetchUrl("https://example.com/", undefined, {
    direct: async () => { throw new PageReadError("Situs menolak akses (HTTP 403)", true) },
    extractors: [extractor("Firecrawl", new Error("HTTP 402")), extractor("Tavily", long)],
  })
  assert.equal(result.via, "Tavily")
  assert.equal(result.text, long)
})

test("fetchUrl: a thin page is retried, then returned with a note", async () => {
  const thin = { direct: async () => ({ page: page("Memuat…"), html: true }) }
  const better = await fetchUrl("https://example.com/", undefined, {
    ...thin, extractors: [extractor("Tavily", long)],
  })
  assert.equal(better.via, "Tavily")

  const kept = await fetchUrl("https://example.com/", undefined, { ...thin, extractors: [] })
  assert.equal(kept.text, "Memuat…")
  assert.match(kept.note ?? "", /tidak lengkap/)

  // Plain text and JSON are allowed to be short.
  const json = await fetchUrl("https://example.com/", undefined, {
    direct: async () => ({ page: page("{}"), html: false }), extractors: [],
  })
  assert.equal(json.note, undefined)
})

test("fetchUrl: gives a clear reason when every read fails", async () => {
  await assert.rejects(
    fetchUrl("https://example.com/", undefined, {
      direct: async () => { throw new PageReadError("Situs menolak akses (HTTP 403)", true) },
      extractors: [extractor("Tavily", "Just a moment... Enable JavaScript and cookies")],
    }),
    (error: Error) => error instanceof PageReadError && /HTTP 403.*Tavily hanya mendapat/.test(error.message)
  )
  // Not worth a retry: a missing page or an image stays missing.
  let called = false
  await assert.rejects(
    fetchUrl("https://example.com/", undefined, {
      direct: async () => { throw new PageReadError("Halaman tidak ditemukan (HTTP 404)", false) },
      extractors: [{ name: "Tavily", extract: async () => { called = true; return { title: "", text: long } } }],
    }),
    /404/
  )
  assert.equal(called, false)
})

const respond = (body: unknown, status = 200): typeof fetch =>
  async () => new Response(JSON.stringify(body), { status })

test("extraction APIs: parse results and report failures", async () => {
  const fire = await firecrawl("k", respond({
    success: true,
    data: { markdown: "# Judul\n\n![logo](x.png)Isi", metadata: { title: "Judul", statusCode: 200 } },
  })).extract("https://example.com/", signal)
  assert.deepEqual(fire, { title: "Judul", text: "# Judul\n\nIsi" })
  await assert.rejects(
    firecrawl("k", respond({ success: true, data: { markdown: "", metadata: { statusCode: 403 } } }))
      .extract("https://example.com/", signal),
    /HTTP 403/
  )
  await assert.rejects(firecrawl("k", respond({}, 401)).extract("https://example.com/", signal), /HTTP 401/)

  const tav = await tavily("k", respond({ results: [{ raw_content: "## Berita\nIsi" }], failed_results: [] }))
    .extract("https://example.com/", signal)
  assert.deepEqual(tav, { title: "Berita", text: "## Berita\nIsi" })
  await assert.rejects(
    tavily("k", respond({ results: [], failed_results: [{ error: "timeout" }] })).extract("https://example.com/", signal),
    /timeout/
  )
  const ex = await exa("k", respond({ results: [{ title: "Judul", text: "Isi [tautan](https://x.y/z)" }], statuses: [{ status: "success" }] }))
    .extract("https://example.com/", signal)
  assert.deepEqual(ex, { title: "Judul", text: "Isi tautan" })
  await assert.rejects(
    exa("k", respond({ results: [], statuses: [{ status: "error", error: { tag: "SOURCE_NOT_AVAILABLE", httpStatusCode: 403 } }] }))
      .extract("https://example.com/", signal),
    /SOURCE_NOT_AVAILABLE, HTTP 403/
  )
  await assert.rejects(
    tavily("k", respond({ detail: { error: "All URLs failed validation." } }, 400)).extract("https://example.com/", signal),
    /HTTP 400: All URLs failed validation/
  )
  assert.equal(errorReason({ detail: [{ msg: 1 }, { message: "x".repeat(300) }] }).length, 160)
  assert.deepEqual(
    configuredExtractors({ EXA_API_KEY: "e", TAVILY_API_KEY: "t", FIRECRAWL_API_KEY: "f" }).map((e) => e.name),
    ["Firecrawl", "Tavily", "Exa"]
  )
})

test("runTool: a failed read tells the model to try another source", async () => {
  const result = await runTool("fetch_url", '{"url":"http://127.0.0.1:1/"}', signal)
  assert.equal(result.ok, false)
  assert.match(result.content, /Jangan menebak.*sumber lain/)
  assert.doesNotMatch(result.summary, /Jangan menebak/)
})

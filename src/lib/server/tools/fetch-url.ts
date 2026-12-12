import { lookup as dnsLookup } from "node:dns"
import http from "node:http"
import https from "node:https"
import { BlockList, isIP, type LookupFunction } from "node:net"
import { pipeline, type Readable } from "node:stream"
import { createBrotliDecompress, createGunzip, createInflate } from "node:zlib"

import { configuredExtractors, type Extractor } from "./extract-api.ts"
import { extractArticle } from "./extract-article.ts"
import { tidyWhitespace } from "./html-to-text.ts"

/** Direct read. Short enough that a fallback still fits in a serverless function's time. */
const DIRECT_TIMEOUT_MS = 8_000
/** Extraction APIs run a browser, so they get a little longer. */
const EXTRACT_TIMEOUT_MS = 12_000
const MAX_REDIRECTS = 5
const MAX_BYTES = 2 * 1024 * 1024
const MAX_TEXT_CHARS = 8_000
/** An HTML page with less text than this is a JavaScript shell or a block page, not content. */
export const MIN_PAGE_CHARS = 500

// Keep the version in step across these headers; a mismatch is itself a bot signal.
const CHROME_MAJOR = "143"
const BROWSER_HEADERS = {
  "user-agent": `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${CHROME_MAJOR}.0.0.0 Safari/537.36`,
  accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
  "accept-language": "id-ID,en;q=0.9",
  // Only encodings decompressed() can decode.
  "accept-encoding": "gzip, deflate, br",
  "cache-control": "no-cache",
  pragma: "no-cache",
  "sec-ch-ua": `"Google Chrome";v="${CHROME_MAJOR}", "Chromium";v="${CHROME_MAJOR}", "Not A(Brand";v="24"`,
  "sec-ch-ua-mobile": "?0",
  "sec-ch-ua-platform": '"Windows"',
  "sec-fetch-dest": "document",
  "sec-fetch-mode": "navigate",
  "sec-fetch-site": "none",
  "sec-fetch-user": "?1",
  "upgrade-insecure-requests": "1",
}

const BLOCKED_MESSAGE = "Alamat lokal atau jaringan internal tidak boleh diakses"

const blockedV4 = new BlockList()
for (const [network, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) {
  blockedV4.addSubnet(network, prefix, "ipv4")
}

// IPv6 is an allowlist: only global unicast, minus ranges that embed or tunnel IPv4.
const globalV6 = new BlockList()
globalV6.addSubnet("2000::", 3, "ipv6")
const blockedV6 = new BlockList()
for (const [network, prefix] of [
  ["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20],
] as const) {
  blockedV6.addSubnet(network, prefix, "ipv6")
}

export function isPublicAddress(address: string): boolean {
  switch (isIP(address)) {
    case 4:
      return !blockedV4.check(address, "ipv4")
    case 6:
      return globalV6.check(address, "ipv6") && !blockedV6.check(address, "ipv6")
    default:
      return false
  }
}

/**
 * Validates addresses at connect time. The socket uses exactly the addresses checked
 * here, so a hostname cannot pass the check and then re-resolve to an internal IP.
 */
export const publicLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, "", 0)
    if (!addresses.length || !addresses.every((a) => isPublicAddress(a.address))) {
      return callback(new Error(BLOCKED_MESSAGE), "", 0)
    }
    if (options.all) return callback(null, addresses)
    callback(null, addresses[0].address, addresses[0].family)
  })
}

export function parsePublicUrl(input: string, base?: URL): URL {
  let url: URL
  try {
    url = new URL(input, base)
  } catch {
    throw new Error("URL tidak valid")
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Hanya URL http dan https yang didukung")
  }
  if (url.username || url.password) {
    throw new Error("URL dengan kredensial tidak didukung")
  }
  // IP literals skip DNS, so publicLookup never sees them.
  const host = url.hostname.replace(/^\[|\]$/g, "")
  if (isIP(host) ? !isPublicAddress(host) : /(^|\.)localhost\.?$/.test(host)) {
    throw new Error(BLOCKED_MESSAGE)
  }
  return url
}

function get(url: URL, signal: AbortSignal): Promise<http.IncomingMessage> {
  return new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http
    client
      .get(url, { agent: false, lookup: publicLookup, signal, headers: BROWSER_HEADERS }, resolve)
      .on("error", reject)
  })
}

function decompressed(response: http.IncomingMessage): Readable {
  const decoders = {
    gzip: createGunzip,
    deflate: createInflate,
    br: createBrotliDecompress,
  }
  const encoding = response.headers["content-encoding"]?.toLowerCase()
  const create = decoders[encoding as keyof typeof decoders]
  // Errors surface to whoever iterates the returned stream.
  return create ? pipeline(response, create(), () => {}) : response
}

async function readBody(response: http.IncomingMessage): Promise<string> {
  const chunks: Buffer[] = []
  let size = 0
  // Leaving the loop early destroys the stream, so oversized pages stop downloading.
  for await (const chunk of decompressed(response)) {
    chunks.push(chunk)
    size += chunk.length
    if (size >= MAX_BYTES) break
  }
  const body = Buffer.concat(chunks).subarray(0, MAX_BYTES)
  const charset = /charset="?([\w-]+)/i.exec(response.headers["content-type"] ?? "")?.[1]
  try {
    return new TextDecoder(charset).decode(body)
  } catch {
    return new TextDecoder().decode(body)
  }
}

/**
 * A read that failed. `retry` says whether an extraction API, which loads the page in a
 * real browser from another network, has a fair chance where we did not.
 */
export class PageReadError extends Error {
  readonly retry: boolean
  constructor(message: string, retry: boolean) {
    super(message)
    this.retry = retry
  }
}

export type FetchedPage = {
  url: string
  title: string
  text: string
  truncated: boolean
  /** "langsung" for our own request, otherwise the extraction API that read it. */
  via: string
  /** Set when the text may not be the whole page, so the model does not fill the gaps. */
  note?: string
}

// Titles of bot-check and block pages from Cloudflare, Akamai, Imperva, DDoS-Guard and others.
const CHALLENGE_TITLE =
  /just a moment|attention required|checking your browser|access denied|pardon our interruption|are you a (robot|human)|verify(ing)? you are (a )?human|security check|ddos-guard|request unsuccessful|bot verification|captcha/i
// Only trusted on short pages: a real article may mention these words.
const CHALLENGE_TEXT =
  /enable javascript|javascript is (disabled|required)|requires javascript|turn on javascript|enable cookies|checking (if the site connection is secure|your browser)|verify you are human|unusual traffic/i

export function looksBlocked(title: string, text: string): boolean {
  return CHALLENGE_TITLE.test(title) || (text.length < 2_000 && CHALLENGE_TEXT.test(text))
}

function describeType(type: string): string {
  if (type === "application/pdf") return "PDF"
  const kind = type.split("/")[0]
  const names: Record<string, string> = { image: "gambar", video: "video", audio: "audio" }
  return names[kind] ? `${names[kind]} (${type})` : type
}

function statusError(status: number, challenged: boolean): PageReadError {
  if (challenged) return new PageReadError("Situs memblokir permintaan dengan pemeriksaan bot", true)
  if (status === 404 || status === 410) return new PageReadError(`Halaman tidak ditemukan (HTTP ${status})`, false)
  if (status === 401 || status === 403) return new PageReadError(`Situs menolak akses (HTTP ${status})`, true)
  if (status === 429) return new PageReadError("Situs membatasi jumlah permintaan (HTTP 429)", true)
  return new PageReadError(`Halaman membalas dengan status HTTP ${status}`, status >= 500)
}

async function fetchDirect(start: URL, signal: AbortSignal): Promise<{ page: FetchedPage; html: boolean }> {
  let url = start

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const response = await get(url, signal)
    const status = response.statusCode ?? 0

    if (status >= 300 && status < 400 && response.headers.location) {
      response.destroy()
      // A redirect to a local address throws a plain Error, which is never retried elsewhere.
      url = parsePublicUrl(response.headers.location, url)
      continue
    }
    if (status < 200 || status >= 300) {
      response.destroy()
      throw statusError(status, response.headers["cf-mitigated"] === "challenge")
    }

    const type = (response.headers["content-type"] ?? "text/html").split(";")[0].trim().toLowerCase()
    const isHtml = type === "text/html" || type === "application/xhtml+xml"
    if (!isHtml && !type.startsWith("text/") && !/[/+](json|xml)$/.test(type)) {
      response.destroy()
      // Extraction APIs parse PDFs; images, media and archives have no text to give.
      throw new PageReadError(
        `URL ini berupa file ${describeType(type)}, bukan halaman web, jadi tidak dibaca sebagai HTML`,
        type === "application/pdf"
      )
    }

    const body = await readBody(response)
    const page = isHtml ? extractArticle(body) : { title: "", text: tidyWhitespace(body) }
    if (isHtml && looksBlocked(page.title, page.text)) {
      throw new PageReadError("Yang terbaca hanya halaman pemeriksaan bot atau permintaan JavaScript", true)
    }
    return { page: toPage(url.href, page, "langsung"), html: isHtml }
  }
  throw new PageReadError("Terlalu banyak pengalihan (redirect)", false)
}

function toPage(url: string, page: { title: string; text: string }, via: string): FetchedPage {
  return {
    url,
    title: page.title,
    text: page.text.slice(0, MAX_TEXT_CHARS),
    truncated: page.text.length > MAX_TEXT_CHARS,
    via,
  }
}

const RETRIED_CODES = new Set([
  "ECONNRESET", "ECONNREFUSED", "ETIMEDOUT", "EHOSTUNREACH", "ENETUNREACH", "EPROTO",
  "ERR_TLS_CERT_ALTNAME_INVALID", "UNABLE_TO_VERIFY_LEAF_SIGNATURE", "CERT_HAS_EXPIRED",
  "Z_DATA_ERROR", "Z_BUF_ERROR", "ERR_STREAM_PREMATURE_CLOSE",
])

/** Turns socket, DNS, and timeout errors into messages the model can act on. */
async function readDirect(url: URL, signal: AbortSignal | undefined) {
  const timeout = AbortSignal.timeout(DIRECT_TIMEOUT_MS)
  try {
    return await fetchDirect(url, signal ? AbortSignal.any([signal, timeout]) : timeout)
  } catch (error) {
    if (signal?.aborted || error instanceof PageReadError) throw error
    if (timeout.aborted) {
      throw new PageReadError(`Halaman tidak merespons dalam ${DIRECT_TIMEOUT_MS / 1000} detik`, true)
    }
    const code = (error as NodeJS.ErrnoException).code ?? ""
    if (code === "ENOTFOUND" || code === "EAI_AGAIN") throw new PageReadError("Domain tidak ditemukan", false)
    if (RETRIED_CODES.has(code)) throw new PageReadError(`Koneksi ke situs gagal (${code})`, true)
    throw error
  }
}

async function readWithExtractor(extractor: Extractor, url: string, signal: AbortSignal | undefined) {
  const timeout = AbortSignal.timeout(EXTRACT_TIMEOUT_MS)
  try {
    const page = await extractor.extract(url, signal ? AbortSignal.any([signal, timeout]) : timeout)
    if (looksBlocked(page.title, page.text)) throw new Error("hanya mendapat halaman pemeriksaan bot")
    if (!page.text) throw new Error("teks kosong")
    return toPage(url, page, extractor.name)
  } catch (error) {
    if (signal?.aborted) throw error
    const reason = timeout.aborted ? "tidak merespons" : error instanceof Error ? error.message : "gagal"
    throw new Error(`${extractor.name} ${reason}`)
  }
}

const THIN_NOTE =
  "Teks halaman ini sangat sedikit. Halaman mungkin baru terisi setelah JavaScript berjalan, " +
  "jadi isinya bisa tidak lengkap. Jangan menebak bagian yang tidak ada; coba sumber lain bila perlu."

/**
 * Reads a page directly with browser-like headers. When that is blocked, returns too little
 * text, or is a PDF, it retries through the configured extraction APIs. Throws a
 * PageReadError with a reason the model can show, never a page it should not trust.
 */
export async function fetchUrl(
  input: string,
  signal?: AbortSignal,
  {
    extractors = configuredExtractors(),
    direct = readDirect,
  }: { extractors?: Extractor[]; direct?: typeof readDirect } = {}
): Promise<FetchedPage> {
  const url = parsePublicUrl(input)
  let thin: FetchedPage | undefined
  let reason: string

  try {
    const { page, html } = await direct(url, signal)
    if (!html || page.text.length >= MIN_PAGE_CHARS) return page
    thin = page
    reason = `Halaman hanya berisi ${page.text.length} karakter teks`
  } catch (error) {
    if (!(error instanceof PageReadError) || !error.retry || signal?.aborted) throw error
    reason = error.message
  }

  const failures: string[] = []
  for (const extractor of extractors) {
    try {
      const page = await readWithExtractor(extractor, url.href, signal)
      if (page.text.length > (thin?.text.length ?? 0)) return page
      failures.push(`${extractor.name} juga hanya mendapat sedikit teks`)
    } catch (error) {
      if (signal?.aborted) throw error
      failures.push((error as Error).message)
    }
  }
  if (failures.length) console.warn(`fetch_url ${url.host}: ${reason}; ${failures.join("; ")}`)

  if (thin) return { ...thin, note: THIN_NOTE }
  throw new PageReadError(failures.length ? `${reason}. ${failures.join(", ")}` : reason, false)
}

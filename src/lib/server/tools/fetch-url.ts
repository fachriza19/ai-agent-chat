import { lookup as dnsLookup } from "node:dns"
import http from "node:http"
import https from "node:https"
import { BlockList, isIP, type LookupFunction } from "node:net"
import { pipeline, type Readable } from "node:stream"
import { createBrotliDecompress, createGunzip, createInflate } from "node:zlib"

import { htmlToText, tidyWhitespace } from "./html-to-text.ts"

const TIMEOUT_MS = 10_000
const MAX_REDIRECTS = 5
const MAX_BYTES = 2 * 1024 * 1024
const MAX_TEXT_CHARS = 8_000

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
      .get(url, {
        agent: false,
        lookup: publicLookup,
        signal,
        headers: {
          "user-agent": "Mozilla/5.0 (compatible; ChatAgent/1.0)",
          accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
          "accept-language": "id,en;q=0.8",
          "accept-encoding": "gzip, deflate, br",
        },
      }, resolve)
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

export type FetchedPage = { url: string; title: string; text: string; truncated: boolean }

async function fetchPage(input: string, signal: AbortSignal): Promise<FetchedPage> {
  let url = parsePublicUrl(input)

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const response = await get(url, signal)
    const status = response.statusCode ?? 0

    if (status >= 300 && status < 400 && response.headers.location) {
      response.destroy()
      url = parsePublicUrl(response.headers.location, url)
      continue
    }
    if (status < 200 || status >= 300) {
      response.destroy()
      throw new Error(`Halaman membalas dengan status HTTP ${status}`)
    }

    const type = (response.headers["content-type"] ?? "text/html").split(";")[0].trim().toLowerCase()
    const isHtml = type === "text/html" || type === "application/xhtml+xml"
    if (!isHtml && !type.startsWith("text/") && !/[/+](json|xml)$/.test(type)) {
      response.destroy()
      throw new Error(`Tipe konten ${type} tidak didukung`)
    }

    const body = await readBody(response)
    const page = isHtml ? htmlToText(body) : { title: "", text: tidyWhitespace(body) }
    return {
      url: url.href,
      title: page.title,
      text: page.text.slice(0, MAX_TEXT_CHARS),
      truncated: page.text.length > MAX_TEXT_CHARS,
    }
  }
  throw new Error("Terlalu banyak pengalihan (redirect)")
}

export async function fetchUrl(input: string, signal?: AbortSignal): Promise<FetchedPage> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS)
  try {
    return await fetchPage(input, signal ? AbortSignal.any([signal, timeout]) : timeout)
  } catch (error) {
    if (timeout.aborted) throw new Error("Halaman tidak merespons dalam 10 detik")
    const code = (error as NodeJS.ErrnoException).code
    if (code === "ENOTFOUND" || code === "EAI_AGAIN") throw new Error("Domain tidak ditemukan")
    throw error
  }
}

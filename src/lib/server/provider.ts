/**
 * Providers that the user adds in the browser: any OpenAI-compatible API. Their base URL comes
 * from the request, so every connection is checked like fetch_url's, or this server could be
 * made to call its own network. Must not be imported from the browser.
 */
import { isIP } from "node:net"

import OpenAI from "openai"
import { Agent, fetch as undiciFetch } from "undici"

import { isPublicAddress, publicLookup } from "./tools/fetch-url.ts"

/** What the browser sends with each request. Never stored on the server. */
export type ProviderConnection = { baseURL: string; apiKey: string }

/** Its message is ours and safe to show. */
export class ProviderUrlError extends Error {}

/** Local providers, such as Ollama on this machine. Never set this on a public deployment. */
export function allowsPrivateProviders(env: Record<string, string | undefined> = process.env) {
  return env.ALLOW_PRIVATE_PROVIDERS === "true"
}

export function parseProviderUrl(input: string, allowPrivate = allowsPrivateProviders()): URL {
  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    throw new ProviderUrlError("Base URL tidak valid. Contoh: https://api.openai.com/v1")
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new ProviderUrlError("Base URL tidak boleh berisi kredensial, query, atau fragmen.")
  }
  if (allowPrivate) {
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new ProviderUrlError("Base URL harus memakai http atau https.")
    }
    return url
  }
  if (url.protocol !== "https:") throw new ProviderUrlError("Base URL harus memakai https.")
  // IP literals skip DNS, so publicLookup never sees them.
  const host = url.hostname.replace(/^\[|\]$/g, "")
  if (isIP(host) ? !isPublicAddress(host) : /(^|\.)localhost\.?$/.test(host)) {
    throw new ProviderUrlError("Alamat lokal atau jaringan internal tidak boleh dipakai sebagai penyedia.")
  }
  return url
}

// Every connection, redirects included, goes only to the public addresses that the lookup checked.
const publicAgent = new Agent({ connect: { lookup: publicLookup } })
const publicFetch = ((input: string | URL | Request, init?: RequestInit) =>
  undiciFetch(input as Parameters<typeof undiciFetch>[0], {
    ...(init as Parameters<typeof undiciFetch>[1]),
    dispatcher: publicAgent,
  })) as unknown as typeof fetch

export function createProviderClient({ baseURL, apiKey }: ProviderConnection) {
  const allowPrivate = allowsPrivateProviders()
  const url = parseProviderUrl(baseURL, allowPrivate)
  return new OpenAI({
    apiKey,
    baseURL: url.href.replace(/\/+$/, ""),
    timeout: 60_000,
    maxRetries: 2,
    ...(!allowPrivate && { fetch: publicFetch }),
  })
}

const MAX_MODELS = 1_000

/** The provider's model ids, sorted. Only the first page: providers send all of them at once. */
export async function listProviderModels(connection: ProviderConnection): Promise<string[]> {
  const page = await createProviderClient(connection).models.list({ timeout: 10_000, maxRetries: 0 })
  const ids = page.data.flatMap((model) =>
    typeof model?.id === "string" && model.id.length > 0 && model.id.length <= 200 ? [model.id] : []
  )
  return [...new Set(ids)].sort((a, b) => a.localeCompare(b)).slice(0, MAX_MODELS)
}

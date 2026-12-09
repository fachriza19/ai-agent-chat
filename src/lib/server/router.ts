/**
 * Talks to Aria Router, the default, or to a provider that the user added: settings, client,
 * request parameters and error messages. Must not be imported from the browser.
 */
import OpenAI from "openai"

import type { ChatError, ThinkingLevel, TokenUsage } from "../chat-protocol.ts"
import { createProviderClient, ProviderUrlError, type ProviderConnection } from "./provider.ts"

// --- Settings and client ---------------------------------------------------

export class MissingConfigError extends Error {}

/** Read per call so that a missing value is reported, not cached. */
function createClient() {
  const apiKey = process.env.ARIA_ROUTER_API_KEY
  const baseURL = process.env.ARIA_ROUTER_BASE_URL
  if (!apiKey || !baseURL || !process.env.AI_MODEL) throw new MissingConfigError()
  // The SDK retries 429, 5xx and connection errors with exponential backoff.
  return new OpenAI({ apiKey, baseURL, timeout: 60_000, maxRetries: 2 })
}

// --- Requests --------------------------------------------------------------

type CreateParams = OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming

/** Leave `thinking` out for models that cannot think. */
export type RouterRequest = Omit<CreateParams, "stream" | "stream_options" | "reasoning_effort"> & {
  thinking?: ThinkingLevel
}

/**
 * `default` sends no effort, so the router decides. That is only for models whose own level is
 * not known, see `resolveThinking`. DeepSeek's `thinking` parameter is not used: the router
 * ignored it when tested. See the README.
 * Other providers follow OpenAI, which has no `max`, so they get its highest common level.
 */
export function buildRequest({ thinking, ...params }: RouterRequest, custom = false): CreateParams {
  if (!thinking || thinking === "default") return params
  const effort = thinking === "off" ? "none" : custom && thinking === "max" ? "high" : thinking
  return { ...params, reasoning_effort: effort as CreateParams["reasoning_effort"] }
}

/**
 * The usage, with its cost, is in the last chunk. Without a provider it goes to Aria Router.
 * A provider's errors are thrown by the call, so they are mapped like the router's.
 */
export async function streamChat(request: RouterRequest, signal: AbortSignal, provider?: ProviderConnection) {
  const client = provider ? createProviderClient(provider) : createClient()
  return client.chat.completions.create(
    { ...buildRequest(request, Boolean(provider)), stream: true, stream_options: { include_usage: true } },
    { signal }
  )
}

/** `cost`, in USD, is the router's own addition. */
export function toTokenUsage(usage: OpenAI.CompletionUsage & { cost?: number }): TokenUsage {
  return {
    promptTokens: usage.prompt_tokens,
    completionTokens: usage.completion_tokens,
    totalTokens: usage.total_tokens,
    ...(typeof usage.cost === "number" && { cost: usage.cost }),
  }
}

/** The raw list: the router adds fields that the SDK's types do not have. */
export async function listModels(): Promise<unknown> {
  const { data } = await createClient().models.list({ timeout: 5_000, maxRetries: 0 })
  return { data }
}

// --- Errors ----------------------------------------------------------------

/** Errors inside a stream have no HTTP status, but the router repeats it as `code`. */
function statusOf(cause: unknown): number | undefined {
  if (!(cause instanceof OpenAI.APIError)) return undefined
  return cause.status ?? (Number(cause.code) || undefined)
}

export function isBadRequest(cause: unknown) {
  return statusOf(cause) === 400
}

const MESSAGES: Record<number, ChatError> = {
  400: { code: "bad_request", message: "Router menolak permintaan ini karena tidak valid. Coba model lain atau mulai percakapan baru." },
  401: { code: "unauthorized", message: "API key salah atau sudah dicabut. Periksa ARIA_ROUTER_API_KEY di server." },
  402: { code: "quota", message: "Kredit habis, batas kredit API key tercapai, atau model ini di luar paket Anda. Isi ulang atau pilih model lain, lalu coba lagi." },
  403: { code: "model_unavailable", message: "API key ini tidak diizinkan memakai model tersebut. Pilih model lain, lalu coba lagi." },
  404: { code: "model_unavailable", message: "Model ini tidak dikenal oleh router. Pilih model lain, lalu coba lagi." },
  413: { code: "too_large", message: "Permintaan terlalu besar. Kurangi gambar atau mulai percakapan baru." },
  429: { code: "rate_limit", message: "Batas permintaan ke penyedia AI tercapai. Tunggu sebentar, lalu coba lagi." },
}

/** For a provider that the user added: the fix is on the Providers page, not the server. */
const CUSTOM_MESSAGES: Record<number, ChatError> = {
  400: { code: "bad_request", message: "Penyedia menolak permintaan ini. Model ini mungkin tidak mendukung alat (tools), gambar, atau thinking. Ubah pengaturannya di halaman Penyedia AI." },
  401: { code: "unauthorized", message: "API key penyedia ini salah atau sudah dicabut. Periksa di halaman Penyedia AI." },
  403: { code: "model_unavailable", message: "API key penyedia ini tidak diizinkan memakai model tersebut. Pilih model lain, lalu coba lagi." },
  404: { code: "model_unavailable", message: "Penyedia tidak mengenal model ini, atau base URL-nya salah. Periksa di halaman Penyedia AI." },
}

/**
 * Maps any failure to a message that is safe to show. Provider text is never forwarded.
 * `custom` is set for a provider that the user added.
 */
export function mapError(cause: unknown, custom = false): { status: number; error: ChatError } {
  if (cause instanceof ProviderUrlError) {
    return { status: 400, error: { code: "bad_request", message: cause.message } }
  }
  if (cause instanceof MissingConfigError) {
    return {
      status: 500,
      error: {
        code: "config",
        message: "Server belum dikonfigurasi. Isi ARIA_ROUTER_API_KEY, ARIA_ROUTER_BASE_URL, dan AI_MODEL di .env.local, lalu jalankan ulang server.",
      },
    }
  }
  const status = statusOf(cause)
  const known = status && ((custom && CUSTOM_MESSAGES[status]) || MESSAGES[status])
  if (status && known) return { status, error: known }
  // No status means the connection failed or broke mid-stream.
  if (status === undefined || status >= 500) {
    return {
      status: 502,
      error: {
        code: "provider_down",
        message: custom
          ? "Penyedia AI tidak dapat dihubungi. Periksa base URL-nya, atau coba lagi beberapa saat lagi."
          : "Penyedia AI sedang tidak dapat dihubungi. Coba lagi beberapa saat lagi.",
      },
    }
  }
  return { status: 500, error: { code: "unknown", message: "Penyedia AI menolak permintaan ini. Coba lagi atau pilih model lain." } }
}

/** Why the router called a request invalid, without the API key and image data. */
export function describeBadRequest(message: string, apiKey = process.env.ARIA_ROUTER_API_KEY) {
  const safe = apiKey ? message.replaceAll(apiKey, "[key]") : message
  return safe.replace(/data:[\w/+.-]+;base64,[A-Za-z0-9+/=]+/g, "[image]").slice(0, 1_000)
}

/**
 * Only a 400 logs the provider's text. Others, such as 401, can echo parts of the key.
 * `apiKey` is the key of a provider that the user added, which is removed as well.
 */
export function logError(scope: string, cause: unknown, apiKey?: string) {
  if (cause instanceof OpenAI.APIError) {
    const status = statusOf(cause)
    console.error(`[${scope}] router error`, {
      status,
      requestId: cause.requestID,
      ...(status === 400 && { details: describeBadRequest(cause.message, apiKey ?? process.env.ARIA_ROUTER_API_KEY) }),
    })
  } else if (cause instanceof Error) {
    console.error(`[${scope}] error`, { name: cause.name, code: (cause as NodeJS.ErrnoException).code })
  } else {
    console.error(`[${scope}] unknown error`)
  }
}

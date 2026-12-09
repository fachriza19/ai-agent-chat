/**
 * The only module that talks to Aria Router: settings, client, request parameters and
 * error messages. Must not be imported from the browser.
 */
import OpenAI from "openai"

import type { ChatError, ThinkingLevel, TokenUsage } from "../chat-protocol.ts"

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
 */
export function buildRequest({ thinking, ...params }: RouterRequest): CreateParams {
  if (!thinking || thinking === "default") return params
  return { ...params, reasoning_effort: thinking === "off" ? "none" : thinking }
}

/** The usage, with its cost, is in the last chunk. */
export async function streamChat(request: RouterRequest, signal: AbortSignal) {
  return createClient().chat.completions.create(
    { ...buildRequest(request), stream: true, stream_options: { include_usage: true } },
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

/** Maps any failure to a message that is safe to show. Provider text is never forwarded. */
export function mapError(cause: unknown): { status: number; error: ChatError } {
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
  if (status && MESSAGES[status]) return { status, error: MESSAGES[status] }
  // No status means the connection failed or broke mid-stream.
  if (status === undefined || status >= 500) {
    return {
      status: 502,
      error: { code: "provider_down", message: "Penyedia AI sedang tidak dapat dihubungi. Coba lagi beberapa saat lagi." },
    }
  }
  return { status: 500, error: { code: "unknown", message: "Penyedia AI menolak permintaan ini. Coba lagi atau pilih model lain." } }
}

/** Why the router called a request invalid, without the API key and image data. */
export function describeBadRequest(message: string, apiKey = process.env.ARIA_ROUTER_API_KEY) {
  const safe = apiKey ? message.replaceAll(apiKey, "[key]") : message
  return safe.replace(/data:[\w/+.-]+;base64,[A-Za-z0-9+/=]+/g, "[image]").slice(0, 1_000)
}

/** Only a 400 logs the provider's text. Others, such as 401, can echo parts of the key. */
export function logError(scope: string, cause: unknown) {
  if (cause instanceof OpenAI.APIError) {
    const status = statusOf(cause)
    console.error(`[${scope}] router error`, {
      status,
      requestId: cause.requestID,
      ...(status === 400 && { details: describeBadRequest(cause.message) }),
    })
  } else if (cause instanceof Error) {
    console.error(`[${scope}] error`, { name: cause.name, code: (cause as NodeJS.ErrnoException).code })
  } else {
    console.error(`[${scope}] unknown error`)
  }
}

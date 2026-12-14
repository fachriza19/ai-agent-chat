/** Contract between the browser and this app's API routes. Safe to import from both. */

export const MAX_MESSAGES = 50
export const MAX_MESSAGE_CHARS = 20_000
/** Reasoning that is sent back with an assistant message. */
export const MAX_REASONING_CHARS = 60_000
export const MAX_IMAGES_PER_MESSAGE = 4
/** In one request, so including earlier messages. */
export const MAX_IMAGES = 10
/** Length of all images in one request together, as data URLs. */
export const MAX_IMAGES_CHARS = 10 * 1024 * 1024

/**
 * `default` is the model's own setting. The others are DeepSeek's effort levels. It also
 * accepts `medium`, but treats it as `high`.
 */
export const THINKING_LEVELS = ["default", "off", "low", "high", "max"] as const
export type ThinkingLevel = (typeof THINKING_LEVELS)[number]
export const DEFAULT_THINKING: ThinkingLevel = "default"

export type ModelOption = {
  id: string
  name: string
  provider: string
  supportsThinking: boolean
  /** What `default` means for this model. Missing when that is not known. */
  defaultThinking?: Exclude<ThinkingLevel, "default">
  supportsVision: boolean
  /** USD per one million tokens. */
  pricePerMillion?: { prompt: number; completion: number }
}

/** Body of `GET /api/models`. */
export type ModelsResponse = { models: ModelOption[]; defaultModel: string | null }

/**
 * Images are base64 data URLs. Content may be empty when there are images.
 * DeepSeek wants its reasoning back when tools are used while thinking.
 */
export type ChatRequestMessage =
  | { role: "user"; content: string; images?: string[] }
  | { role: "assistant"; content: string; reasoning?: string }

export type ChatErrorCode =
  | "bad_request"
  | "config"
  | "unauthorized"
  | "model_unavailable"
  | "quota"
  | "rate_limit"
  | "too_large"
  | "unreadable"
  | "unreadableTruncated"
  | "provider_down"
  | "network"
  | "network_stalled"
  | "image"
  | "unknown"

export type ChatError = { code: ChatErrorCode; message: string }

export type TokenUsage = {
  promptTokens: number
  completionTokens: number
  totalTokens: number
  /** USD, when the gateway reports it. */
  cost?: number
}

/** `length`: hit max_tokens. `max_steps`: hit the tool-loop limit. */
export type FinishReason = "stop" | "length" | "max_steps"

/** The response body is newline-delimited JSON, one event per line. */
export type ChatEvent =
  | { type: "start"; model: string }
  | { type: "reasoning"; delta: string }
  | { type: "text"; delta: string }
  | { type: "tool_call"; id: string; name: string; arguments: string }
  | { type: "tool_result"; id: string; ok: boolean; summary: string; sources?: Source[] }
  /** Running total for the whole turn; replaces any earlier usage event. */
  | { type: "usage"; usage: TokenUsage }
  | { type: "done"; reason: FinishReason }
  | { type: "error"; error: ChatError }

/** Prices are per unit. The date is YYYY-MM-DD, or null when it is not on the receipt. */
export type Receipt = {
  merchant: string
  date: string | null
  total: number
  currency: string
  items: { name: string; qty: number; price: number }[]
  category: string
}

/** Body of `POST /api/receipt`. Errors are `{ error: ChatError }`. */
export type ReceiptResponse = { receipt: Receipt; model: string; usage?: TokenUsage }

/**
 * An OpenAI-compatible provider that the user added. The browser keeps it and sends it with
 * each chat request; the server never stores it. The flags are what the user says the model can do.
 */
export type ProviderTarget = { baseURL: string; apiKey: string; vision: boolean; thinking: boolean; tools: boolean }

/** Body of `POST /api/providers/models`, which takes `{ baseURL, apiKey }`. */
export type ProviderModelsResponse = { models: string[] }

/**
 * While a reply runs, the server sends an empty line at least this often. The browser treats
 * a stream that stays silent for STALL_MS as a dead connection.
 */
export const HEARTBEAT_MS = 10_000
export const STALL_MS = 45_000

/** A page that a tool found or read, which the answer can cite. */
export type Source = { url: string; title: string }

export const MAX_NICKNAME_CHARS = 50
export const MAX_ABOUT_CHARS = 1_500
export const MAX_INSTRUCTIONS_CHARS = 1_500

/**
 * What the user told the assistant about themselves in Personalisasi. The browser keeps it and
 * sends it with each chat request; the server adds it to the system prompt and stores nothing.
 * Empty fields are left out.
 */
export type Personalization = {
  /** What the assistant calls the user. */
  nickname?: string
  /** Work, interests, context. */
  about?: string
  /** How the assistant should answer. */
  instructions?: string
}

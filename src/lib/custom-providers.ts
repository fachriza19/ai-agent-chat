/**
 * Providers that the user adds on the Providers page. They live in this browser only, next to
 * Aria Router's models, which come from the server. Pure functions, safe to test in Node.
 */
import type { ModelOption, ProviderTarget } from "./chat-protocol.ts"

export type CustomModel = {
  /** As the provider names it, e.g. `gpt-5-mini`. */
  id: string
  vision: boolean
  thinking: boolean
  tools: boolean
}

export type CustomProvider = {
  id: string
  name: string
  baseURL: string
  apiKey: string
  models: CustomModel[]
}

const PREFIX = "custom:"

/** Unique next to the router's ids, which never contain this prefix. */
export function customModelId(providerId: string, modelId: string) {
  return `${PREFIX}${providerId}:${modelId}`
}

export function isCustomModelId(id: string | undefined) {
  return Boolean(id?.startsWith(PREFIX))
}

const isString = (value: unknown): value is string => typeof value === "string" && value.trim() !== ""

function parseModel(value: unknown): CustomModel[] {
  const model = value as Partial<CustomModel> | null
  if (!model || !isString(model.id)) return []
  return [{ id: model.id, vision: model.vision === true, thinking: model.thinking === true, tools: model.tools !== false }]
}

/** Model IDs typed or pasted in bulk: split on commas and line breaks only, trimmed, without repeats. */
export function splitModelIds(text: string): string[] {
  return [...new Set(text.split(/[,\r\n]+/).map((id) => id.trim()).filter(Boolean))]
}

/** Skips anything that is not a provider, such as one that an earlier version saved. */
export function parseProviders(saved: string | null): CustomProvider[] {
  let data: unknown
  try {
    data = JSON.parse(saved ?? "[]")
  } catch {
    return []
  }
  if (!Array.isArray(data)) return []
  return data.flatMap((value): CustomProvider[] => {
    const provider = value as Partial<CustomProvider> | null
    if (!provider || ![provider.id, provider.name, provider.baseURL, provider.apiKey].every(isString)) return []
    return [
      {
        id: provider.id!,
        name: provider.name!,
        baseURL: provider.baseURL!,
        apiKey: provider.apiKey!,
        models: Array.isArray(provider.models) ? provider.models.flatMap(parseModel) : [],
      },
    ]
  })
}

/** For the model picker, after the router's models. */
export function toModelOptions(providers: CustomProvider[]): ModelOption[] {
  return providers.flatMap((provider) =>
    provider.models.map((model) => ({
      id: customModelId(provider.id, model.id),
      name: model.id.slice(model.id.lastIndexOf("/") + 1),
      provider: provider.name,
      supportsThinking: model.thinking,
      supportsVision: model.vision,
    }))
  )
}

/** What a chat request needs for a model id. The router's ids are sent as they are. */
export function requestTarget(
  providers: CustomProvider[],
  id: string | undefined
): { model?: string; provider?: ProviderTarget } {
  if (!isCustomModelId(id)) return { model: id }
  for (const provider of providers) {
    for (const model of provider.models) {
      if (customModelId(provider.id, model.id) === id) {
        const { baseURL, apiKey } = provider
        return { model: model.id, provider: { baseURL, apiKey, vision: model.vision, thinking: model.thinking, tools: model.tools } }
      }
    }
  }
  // Deleted in another tab: the server's default answers instead.
  return {}
}

/** Shows only the end of a key, e.g. `sk-…9f3a`. */
export function maskKey(key: string) {
  if (key.length <= 8) return "••••"
  return `${key.slice(0, 3)}…${key.slice(-4)}`
}

/** Base URLs of OpenAI-compatible APIs, for the form. */
export const PRESETS: { name: string; baseURL: string }[] = [
  { name: "OpenAI", baseURL: "https://api.openai.com/v1" },
  { name: "OpenRouter", baseURL: "https://openrouter.ai/api/v1" },
  { name: "Anthropic", baseURL: "https://api.anthropic.com/v1" },
  { name: "Google Gemini", baseURL: "https://generativelanguage.googleapis.com/v1beta/openai" },
  { name: "Groq", baseURL: "https://api.groq.com/openai/v1" },
  { name: "DeepSeek", baseURL: "https://api.deepseek.com/v1" },
  { name: "Mistral", baseURL: "https://api.mistral.ai/v1" },
  { name: "Together AI", baseURL: "https://api.together.xyz/v1" },
]

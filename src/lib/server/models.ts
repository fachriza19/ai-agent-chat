import { z } from "zod"

import type { ModelOption } from "../chat-protocol.ts"
import { listModels, logError } from "./router.ts"

const FRESH_MS = 10 * 60_000
const RETRY_MS = 30_000

const price = z.coerce.number().nonnegative()

const gatewayModel = z.object({
  id: z.string().min(1),
  mode: z.string().nullish(),
  owned_by: z.string().nullish(),
  supports_reasoning: z.boolean().nullish(),
  supports_vision: z.boolean().nullish(),
  pricing: z.object({ prompt: price, completion: price }).nullish().catch(null),
})

const PROVIDERS: Record<string, string> = {
  alibaba: "Alibaba",
  anthropic: "Anthropic",
  byteplus: "BytePlus",
  deepseek: "DeepSeek",
  gemini: "Google",
  mimo: "Xiaomi MiMo",
  moonshoot: "Moonshot AI",
  "netra-runtime": "Netra",
  openai: "OpenAI",
  sumopod: "SumoPod",
  tencent: "Tencent",
  xai: "xAI",
  "z.ai": "Z.ai",
}

/** Keeps chat models only and skips entries that do not look as expected. */
export function parseModels(body: unknown): ModelOption[] {
  const data = z.object({ data: z.array(z.unknown()) }).parse(body).data
  return data
    .flatMap((item): ModelOption[] => {
      const { data: model } = gatewayModel.safeParse(item)
      if (!model || (model.mode && model.mode !== "chat")) return []
      const owner = model.owned_by ?? ""
      return [
        {
          id: model.id,
          name: model.id.slice(model.id.lastIndexOf("/") + 1),
          provider: PROVIDERS[owner] ?? (owner || "Lainnya"),
          supportsThinking: model.supports_reasoning ?? false,
          supportsVision: model.supports_vision ?? false,
          ...(model.pricing && {
            pricePerMillion: {
              prompt: model.pricing.prompt * 1e6,
              completion: model.pricing.completion * 1e6,
            },
          }),
        },
      ]
    })
    .sort((a, b) => a.provider.localeCompare(b.provider) || a.name.localeCompare(b.name))
}

let cache: { models: ModelOption[]; expiresAt: number } = { models: [], expiresAt: 0 }

async function fetchModels(): Promise<ModelOption[]> {
  if (cache.expiresAt > Date.now()) return cache.models
  try {
    const models = parseModels(await listModels())
    // The SDK turns a body it cannot read into an empty list.
    if (models.length === 0) throw new Error("The router's model list is empty")
    cache = { models, expiresAt: Date.now() + FRESH_MS }
  } catch (cause) {
    logError("models", cause)
    // Keep serving the previous list and try again shortly.
    cache = { models: cache.models, expiresAt: Date.now() + RETRY_MS }
  }
  return cache.models
}

/**
 * The chat models named in ALLOWED_MODELS, in that order, or all of them if it is empty.
 * Without a list from the router the named models stay usable, but nothing is known about
 * them, so images and thinking are off.
 */
export function pickModels(models: ModelOption[], allowed: string | undefined): ModelOption[] {
  const ids = [...new Set((allowed ?? "").split(",").map((id) => id.trim()).filter(Boolean))]
  if (ids.length === 0) return models
  if (models.length > 0) return ids.flatMap((id) => models.find((model) => model.id === id) ?? [])
  return ids.map((id) => ({ id, name: id, provider: "Lainnya", supportsThinking: false, supportsVision: false }))
}

/** The models the user may pick. The default is AI_MODEL, or the first one if it is not allowed. */
export async function getModels(): Promise<{ models: ModelOption[]; defaultModel: string | null }> {
  const models = pickModels(await fetchModels(), process.env.ALLOWED_MODELS)
  const fallback = models.find((model) => model.id === process.env.AI_MODEL) ?? models[0]
  return { models, defaultModel: fallback?.id ?? null }
}

/** Undefined when the model is not allowed. Without an id it is the default model. */
export async function findModel(id?: string): Promise<ModelOption | undefined> {
  const { models, defaultModel } = await getModels()
  return models.find((model) => model.id === (id ?? defaultModel))
}

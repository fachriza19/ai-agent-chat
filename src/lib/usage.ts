import { numberLocale, translate as text, type Language } from "./i18n.ts"
import type { TokenUsage } from "./chat-protocol.ts"

export function addUsage(a: TokenUsage | undefined, b: TokenUsage | undefined): TokenUsage | undefined {
  if (!a || !b) return a ?? b
  return {
    promptTokens: a.promptTokens + b.promptTokens,
    completionTokens: a.completionTokens + b.completionTokens,
    totalTokens: a.totalTokens + b.totalTokens,
    ...((a.cost ?? b.cost) !== undefined && { cost: (a.cost ?? 0) + (b.cost ?? 0) }),
  }
}

const numberFormat = (lang: Language) => new Intl.NumberFormat(numberLocale(lang))
const costFormat = (lang: Language) =>
  new Intl.NumberFormat(numberLocale(lang), {
    style: "currency",
    currency: "USD",
    maximumSignificantDigits: 2,
  })

export function formatUsage({ promptTokens, completionTokens, totalTokens, cost }: TokenUsage, lang: Language = "id") {
  const tokens = text(lang, "usage.tokens", {
    total: numberFormat(lang).format(totalTokens),
    prompt: numberFormat(lang).format(promptTokens),
    completion: numberFormat(lang).format(completionTokens),
  })
  return cost === undefined ? tokens : text(lang, "usage.cost", { tokens, cost: costFormat(lang).format(cost) })
}

/** Total tokens and cost, for a phone's footer, where the full breakdown takes two lines. */
export function formatUsageShort({ totalTokens, cost }: TokenUsage, lang: Language = "id") {
  const tokens = text(lang, "usage.short", { total: numberFormat(lang).format(totalTokens) })
  return cost === undefined ? tokens : `${tokens} · ${costFormat(lang).format(cost)}`
}

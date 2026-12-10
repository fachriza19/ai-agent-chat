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

const numberFormat = new Intl.NumberFormat("id-ID")
const costFormat = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "USD",
  maximumSignificantDigits: 2,
})

export function formatUsage({ promptTokens, completionTokens, totalTokens, cost }: TokenUsage) {
  const tokens = `${numberFormat.format(totalTokens)} token (${numberFormat.format(promptTokens)} masuk, ${numberFormat.format(completionTokens)} keluar)`
  return cost === undefined ? tokens : `${tokens}, biaya ${costFormat.format(cost)}`
}

/** Total tokens and cost, for a phone's footer, where the full breakdown takes two lines. */
export function formatUsageShort({ totalTokens, cost }: TokenUsage) {
  const tokens = `${numberFormat.format(totalTokens)} token`
  return cost === undefined ? tokens : `${tokens} · ${costFormat.format(cost)}`
}

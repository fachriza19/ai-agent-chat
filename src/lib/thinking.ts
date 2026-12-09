import { DEFAULT_THINKING, THINKING_LEVELS, type ThinkingLevel } from "./chat-protocol.ts"
import { createPreference, usePreference } from "./preference.ts"

/** The level chosen for each model, as JSON. */
const thinkingPreference = createPreference("ai-agent-chat:thinking")

/** Skips anything that is not a level, such as one that an earlier version offered. */
export function parseLevels(saved: string | null): Record<string, ThinkingLevel> {
  try {
    const entries = Object.entries(JSON.parse(saved ?? "{}") ?? {})
    return Object.fromEntries(
      entries.filter((entry): entry is [string, ThinkingLevel] => THINKING_LEVELS.includes(entry[1] as ThinkingLevel))
    )
  } catch {
    return {}
  }
}

/** Every model keeps its own level. One that was never set uses the default. */
export function levelFor(levels: Record<string, ThinkingLevel>, model: string | undefined): ThinkingLevel {
  return (model && levels[model]) || DEFAULT_THINKING
}

export function useThinking(model: string | undefined) {
  const levels = parseLevels(usePreference(thinkingPreference))
  const thinking = levelFor(levels, model)
  function setThinking(level: ThinkingLevel) {
    if (model) thinkingPreference.set(JSON.stringify({ ...levels, [model]: level }))
  }
  return [thinking, setThinking] as const
}

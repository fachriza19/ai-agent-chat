import { MAX_ABOUT_CHARS, MAX_INSTRUCTIONS_CHARS, MAX_NICKNAME_CHARS, type Personalization } from "./chat-protocol.ts"

/** What the settings page keeps. `enabled` off keeps the text but sends nothing. */
export type PersonalizationSettings = Required<Personalization> & { enabled: boolean }

export const EMPTY_PERSONALIZATION: PersonalizationSettings = { enabled: true, nickname: "", about: "", instructions: "" }

const LIMITS = { nickname: MAX_NICKNAME_CHARS, about: MAX_ABOUT_CHARS, instructions: MAX_INSTRUCTIONS_CHARS } as const
const FIELDS = Object.keys(LIMITS) as (keyof typeof LIMITS)[]

/** Reads what localStorage holds. Anything unreadable becomes the empty settings. */
export function parsePersonalization(raw: string | null): PersonalizationSettings {
  let value: unknown
  try {
    value = raw ? JSON.parse(raw) : null
  } catch {
    value = null
  }
  if (!value || typeof value !== "object") return EMPTY_PERSONALIZATION
  const saved = value as Record<string, unknown>
  const text = (key: keyof typeof LIMITS) =>
    typeof saved[key] === "string" ? (saved[key] as string).slice(0, LIMITS[key]) : ""
  return {
    enabled: saved.enabled !== false,
    nickname: text("nickname"),
    about: text("about"),
    instructions: text("instructions"),
  }
}

/** What goes with a chat request: trimmed, non-empty fields only, or nothing at all. */
export function requestPersonalization(settings: PersonalizationSettings): Personalization | undefined {
  if (!settings.enabled) return undefined
  const result: Personalization = {}
  for (const key of FIELDS) {
    const value = settings[key].trim()
    if (value) result[key] = value
  }
  return Object.keys(result).length > 0 ? result : undefined
}

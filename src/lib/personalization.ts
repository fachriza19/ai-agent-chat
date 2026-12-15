import { MAX_ABOUT_CHARS, MAX_INSTRUCTIONS_CHARS, MAX_NICKNAME_CHARS, type Personalization } from "./chat-protocol.ts"

/** What the settings page keeps. `enabled` off keeps the text but sends nothing. */
export type PersonalizationSettings = {
  enabled: boolean
  nickname: string
  about: string
  /** Up to three switchable custom-instruction sets. */
  instructionSlots: [string, string, string]
  /** Which set the assistant uses. */
  activeSlot: number
}

export const INSTRUCTION_SLOTS = 3

export const EMPTY_PERSONALIZATION: PersonalizationSettings = {
  enabled: true,
  nickname: "",
  about: "",
  instructionSlots: ["", "", ""],
  activeSlot: 0,
}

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
  const text = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : "")
  // Saves before the sets kept one instructions string; it becomes set 1.
  const slots = saved.instructionSlots !== undefined ? saved.instructionSlots : [saved.instructions]
  const list = Array.isArray(slots) ? slots : []
  const instructionSlots = [0, 1, 2].map((index) => text(list[index], MAX_INSTRUCTIONS_CHARS)) as PersonalizationSettings["instructionSlots"]
  const activeSlot =
    typeof saved.activeSlot === "number" && Number.isInteger(saved.activeSlot) && saved.activeSlot >= 0 && saved.activeSlot < INSTRUCTION_SLOTS
      ? saved.activeSlot
      : 0
  return {
    enabled: saved.enabled !== false,
    nickname: text(saved.nickname, MAX_NICKNAME_CHARS),
    about: text(saved.about, MAX_ABOUT_CHARS),
    instructionSlots,
    activeSlot,
  }
}

/** What goes with a chat request: trimmed, non-empty fields only, or nothing at all. */
export function requestPersonalization(settings: PersonalizationSettings): Personalization | undefined {
  if (!settings.enabled) return undefined
  const result: Personalization = {}
  const nickname = settings.nickname.trim()
  const about = settings.about.trim()
  const instructions = (settings.instructionSlots[settings.activeSlot] ?? "").trim()
  if (nickname) result.nickname = nickname
  if (about) result.about = about
  if (instructions) result.instructions = instructions
  return Object.keys(result).length > 0 ? result : undefined
}

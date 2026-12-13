import { useMemo } from "react"

import { parsePersonalization, type PersonalizationSettings } from "./personalization.ts"
import { createPreference, usePreference } from "./preference.ts"

const personalizationPreference = createPreference("ai-agent-chat:personalization:v1")

/** Shared between tabs. `raw` changes when the saved value does, including on hydration. */
export function usePersonalization(): { raw: string | null; settings: PersonalizationSettings } {
  const raw = usePreference(personalizationPreference)
  return useMemo(() => ({ raw, settings: parsePersonalization(raw) }), [raw])
}

export function savePersonalization(settings: PersonalizationSettings) {
  personalizationPreference.set(JSON.stringify(settings))
}

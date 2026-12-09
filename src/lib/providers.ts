import { useMemo } from "react"

import { parseProviders, type CustomProvider } from "./custom-providers.ts"
import { createPreference, usePreference } from "./preference.ts"

/** Holds the API keys too. They stay in this browser and go to this app's server only with a request. */
const providersPreference = createPreference("ai-agent-chat:providers:v1")

/** Shared between tabs; empty until hydration. */
export function useProviders(): CustomProvider[] {
  const saved = usePreference(providersPreference)
  return useMemo(() => parseProviders(saved), [saved])
}

export function saveProviders(providers: CustomProvider[]) {
  providersPreference.set(JSON.stringify(providers))
}

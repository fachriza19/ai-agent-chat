import { useEffect, useMemo, useState } from "react"

import type { ModelOption, ModelsResponse } from "@/lib/chat-protocol"
import { requestTarget, toModelOptions } from "@/lib/custom-providers"
import { createPreference, usePreference } from "@/lib/preference"
import { useProviders } from "@/lib/providers"

const modelPreference = createPreference("ai-agent-chat:model")

/**
 * The models on offer, Aria Router's then the user's own providers', and the selected one.
 * Until they load, the server's default is used. `target` is what a request sends for it.
 */
export function useModels() {
  const [{ models: routerModels, defaultModel }, setResponse] = useState<ModelsResponse>({ models: [], defaultModel: null })
  const preferred = usePreference(modelPreference)
  const providers = useProviders()
  const models = useMemo(() => [...routerModels, ...toModelOptions(providers)], [routerModels, providers])

  useEffect(() => {
    const controller = new AbortController()
    fetch("/api/models", { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then(setResponse)
      // The chat still works without a list; only the picker is missing.
      .catch(() => {})
    return () => controller.abort()
  }, [])

  const find = (id: string | null) => models.find((model) => model.id === id)
  const selected: ModelOption | undefined = find(preferred) ?? find(defaultModel)
  const target = useMemo(() => requestTarget(providers, selected?.id), [providers, selected?.id])
  return { models, selected, target, select: modelPreference.set }
}

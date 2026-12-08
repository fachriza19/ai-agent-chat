import { useEffect, useState } from "react"

import type { ModelOption, ModelsResponse } from "@/lib/chat-protocol"
import { createPreference, usePreference } from "@/lib/preference"

const modelPreference = createPreference("ai-agent-chat:model")

/** The models on offer and the selected one. Until they load, the server's default is used. */
export function useModels() {
  const [{ models, defaultModel }, setResponse] = useState<ModelsResponse>({ models: [], defaultModel: null })
  const preferred = usePreference(modelPreference)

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
  return { models, selected, select: modelPreference.set }
}

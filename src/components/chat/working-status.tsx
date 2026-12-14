"use client"

import { useEffect, useState } from "react"

import { AiStatus } from "@/components/ui/ai-status"
import { thinkingLabels } from "@/lib/i18n"
import { useLanguage } from "@/lib/i18n-client"
import type { AgentPhase, AssistantPart } from "@/lib/chat-store"

const LABEL_MS = 3500

function statusFor(phase: AgentPhase, part: AssistantPart | undefined, thinkingLabel: string, t: ReturnType<typeof useLanguage>["t"]) {
  if (phase === "streaming") return { state: "writing", label: t("status.writing") }
  if (part?.type !== "tool" || part.result) return { state: "thinking", label: thinkingLabel }
  switch (part.name) {
    case "web_search":
      return { state: "researching", label: t("status.web") }
    case "fetch_url":
      return { state: "researching", label: t("status.reading") }
    case "calculate":
      return { state: "analyzing", label: t("status.calculate") }
    case "get_current_time":
      return { state: "analyzing", label: t("status.time") }
    default:
      return { state: "analyzing", label: t("status.tool") }
  }
}

/** Shows what the agent is doing for as long as a reply is in progress. */
export function WorkingStatus({ phase, lastPart }: { phase: AgentPhase; lastPart?: AssistantPart }) {
  const { t, lang } = useLanguage()
  const [step, setStep] = useState(0)
  const labels = thinkingLabels(lang)

  useEffect(() => {
    const id = setInterval(() => setStep((value) => Math.min(value + 1, labels.length - 1)), LABEL_MS)
    return () => clearInterval(id)
  }, [labels.length])

  return <AiStatus {...statusFor(phase, lastPart, labels[step], t)} className="mt-2 h-7 first:mt-0" />
}

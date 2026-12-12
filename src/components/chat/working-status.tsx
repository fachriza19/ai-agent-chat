"use client"

import { useEffect, useState } from "react"

import { AiStatus } from "@/components/ui/ai-status"
import type { AgentPhase, AssistantPart } from "@/lib/chat-store"

const THINKING_LABELS = ["Berpikir", "Menimbang jawaban", "Merangkai kata", "Masih berpikir"]
const LABEL_MS = 3500

function statusFor(phase: AgentPhase, part: AssistantPart | undefined, thinkingLabel: string) {
  if (phase === "streaming") return { state: "writing", label: "Menulis" }
  if (part?.type !== "tool" || part.result) return { state: "thinking", label: thinkingLabel }
  switch (part.name) {
    case "web_search":
      return { state: "researching", label: "Mencari di web" }
    case "fetch_url":
      return { state: "researching", label: "Membaca halaman" }
    case "calculate":
      return { state: "analyzing", label: "Menghitung" }
    case "get_current_time":
      return { state: "analyzing", label: "Mengecek waktu" }
    default:
      return { state: "analyzing", label: "Menjalankan alat" }
  }
}

/** Shows what the agent is doing for as long as a reply is in progress. */
export function WorkingStatus({ phase, lastPart }: { phase: AgentPhase; lastPart?: AssistantPart }) {
  const [step, setStep] = useState(0)

  useEffect(() => {
    const id = setInterval(() => setStep((value) => Math.min(value + 1, THINKING_LABELS.length - 1)), LABEL_MS)
    return () => clearInterval(id)
  }, [])

  return <AiStatus {...statusFor(phase, lastPart, THINKING_LABELS[step])} className="mt-2 h-7 first:mt-0" />
}

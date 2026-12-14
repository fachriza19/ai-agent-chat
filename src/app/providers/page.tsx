import type { Metadata } from "next"

import { ProvidersPage } from "@/components/providers/providers-page"

export const metadata: Metadata = {
  title: "AI Providers · Fala Assistance",
  description: "Add OpenAI-compatible AI providers next to the built-in models.",
}

export default function Page() {
  return <ProvidersPage />
}

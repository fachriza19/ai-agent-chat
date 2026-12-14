import type { Metadata } from "next"

import { PersonalizationPage } from "@/components/personalization/personalization-page"

export const metadata: Metadata = {
  title: "Personalization · Fala Assistance",
  description: "Set your nickname, info about you, and how the assistant answers.",
}

export default function Page() {
  return <PersonalizationPage />
}

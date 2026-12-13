import type { Metadata } from "next"

import { PersonalizationPage } from "@/components/personalization/personalization-page"

export const metadata: Metadata = {
  title: "Personalisasi · Asisten AI",
  description: "Atur nama panggilan, info tentang Anda, dan cara asisten menjawab.",
}

export default function Page() {
  return <PersonalizationPage />
}

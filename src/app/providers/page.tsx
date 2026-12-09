import type { Metadata } from "next"

import { ProvidersPage } from "@/components/providers/providers-page"

export const metadata: Metadata = {
  title: "Penyedia AI · Asisten AI",
  description: "Tambahkan penyedia AI yang kompatibel dengan OpenAI di samping model bawaan.",
}

export default function Page() {
  return <ProvidersPage />
}

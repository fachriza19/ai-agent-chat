import type { Metadata } from "next"
import { Geist_Mono, Plus_Jakarta_Sans } from "next/font/google"

import { TooltipProvider } from "@/components/ui/tooltip"
import { themeScript } from "@/lib/theme-script"

import "./globals.css"

const sans = Plus_Jakarta_Sans({ variable: "--font-sans", subsets: ["latin"] })
const code = Geist_Mono({ variable: "--font-code", subsets: ["latin"] })

export const metadata: Metadata = {
  title: "Asisten AI",
  description: "Asisten AI yang bisa mengecek waktu, berhitung, dan membaca halaman web.",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The theme script adds a class before React hydrates, which is expected.
    <html lang="id" suppressHydrationWarning className={`${sans.variable} ${code.variable} antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
      </body>
    </html>
  )
}

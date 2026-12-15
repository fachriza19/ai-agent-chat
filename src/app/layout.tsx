import type { Metadata, Viewport } from "next"
import { Geist_Mono, Plus_Jakarta_Sans } from "next/font/google"

import { Toaster } from "@/components/ui/toaster"
import { TooltipProvider } from "@/components/ui/tooltip"
import { themeScript } from "@/lib/theme-script"

import "./globals.css"

const sans = Plus_Jakarta_Sans({ variable: "--font-sans", subsets: ["latin"] })
const code = Geist_Mono({ variable: "--font-code", subsets: ["latin"] })

export const metadata: Metadata = {
  title: "Fala Assistance",
  description: "An AI assistant that checks the time, calculates, and reads web pages.",
  applicationName: "Fala Assistance",
  // Opened from the iOS home screen, the app runs full screen under a see-through status bar.
  appleWebApp: { title: "Fala Assistance", statusBarStyle: "black-translucent" },
  // iOS would otherwise turn prices and other numbers in replies into phone links.
  formatDetection: { telephone: false },
  // Next.js writes only the standard mobile-web-app-capable tag; iOS before 17 needs Apple's own.
  other: { "apple-mobile-web-app-capable": "yes" },
}

export const viewport: Viewport = {
  // Draws under the notch and the home indicator; the page pads itself with the safe-area insets.
  viewportFit: "cover",
  // Android shrinks the page above the keyboard, so the message box and the header both stay in view.
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f4f5" },
    { media: "(prefers-color-scheme: dark)", color: "#18191c" },
  ],
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The theme script adds a class before React hydrates, which is expected.
    <html lang="en" suppressHydrationWarning className={`${sans.variable} ${code.variable} antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        {/*
          The status bar of the home-screen app always has white text, so it sits on the darkest grey in both themes.
          The inset is zero in a browser tab, where this takes no room.
        */}
        <div aria-hidden className="fixed inset-x-0 top-0 z-[60] h-[env(safe-area-inset-top)] bg-[#1e1f23]" />
        <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
        {/* Top center, under the home-screen status bar strip, like the previous toaster. */}
        <Toaster position="top-center" />
      </body>
    </html>
  )
}

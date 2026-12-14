import type { MetadataRoute } from "next"

// Lets Android and desktop Chrome install the app. iOS reads the appleWebApp metadata and apple-icon.png instead.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Fala Assistance",
    short_name: "Fala Assistance",
    description: "An AI assistant that checks the time, calculates, and reads web pages.",
    lang: "en",
    start_url: "/",
    scope: "/",
    display: "standalone",
    // The darkest grey of the palette, so the splash screen and the icon match.
    background_color: "#1e1f23",
    theme_color: "#1e1f23",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}

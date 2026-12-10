import type { MetadataRoute } from "next"

// Lets Android and desktop Chrome install the app. iOS reads the appleWebApp metadata and apple-icon.png instead.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Asisten AI",
    short_name: "Asisten AI",
    description: "Asisten AI yang bisa mengecek waktu, berhitung, dan membaca halaman web.",
    lang: "id",
    start_url: "/",
    scope: "/",
    display: "standalone",
    // The navy of the dark theme and of the icons, so the splash screen and the icon match.
    background_color: "#0b132b",
    theme_color: "#0b132b",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}

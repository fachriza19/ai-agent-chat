import { useEffect } from "react"

import { createPreference } from "@/lib/preference"
import { THEME_KEY } from "@/lib/theme-script"

const DARK_QUERY = "(prefers-color-scheme: dark)"

export const themePreference = createPreference(THEME_KEY, applyTheme)

function applyTheme(): void {
  const theme = themePreference.get()
  const dark = theme === "dark" || (theme !== "light" && matchMedia(DARK_QUERY).matches)
  document.documentElement.classList.toggle("dark", dark)
  // CodeBlock follows the OS instead of the app unless one of the two classes is present.
  document.documentElement.classList.toggle("light", !dark)
}

/** Follows the OS while the page is open, e.g. when it switches to dark at sunset. */
export function useSystemThemeSync() {
  useEffect(() => {
    const media = matchMedia(DARK_QUERY)
    media.addEventListener("change", applyTheme)
    return () => media.removeEventListener("change", applyTheme)
  }, [])
}

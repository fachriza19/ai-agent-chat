"use client"

import { ThemeSelector, type ThemeOption } from "@/components/ui/theme-selector"
import { usePreference } from "@/lib/preference"
import { themePreference } from "@/lib/theme"

// Miniatures of this app's own light and dark colours from globals.css.
const LIGHT = { sidebar: "#ebebed", panel: "#ffffff", border: "#dcdde0", strong: "#2e7d32", muted: "#dfe0e3", tile: "#f4f4f5" }
const DARK = { sidebar: "#1e1f23", panel: "#24252b", border: "#313338", strong: "#5fbf4f", muted: "#4b4d50", tile: "#18191c" }

const THEMES: ThemeOption[] = [
  { value: "light", label: "Terang", colors: LIGHT },
  { value: "dark", label: "Gelap", colors: DARK },
  { value: "system", label: "Otomatis", colors: { ...LIGHT, sidebar: DARK.sidebar, muted: "#4b4d50" } },
]

export function ThemePicker() {
  return (
    <ThemeSelector
      themes={THEMES}
      value={usePreference(themePreference) ?? "system"}
      onChange={themePreference.set}
      className="gap-4 border-t border-sidebar-border p-4 *:gap-2"
    />
  )
}

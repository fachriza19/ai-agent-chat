"use client"

import { ThemeSelector, type ThemeOption } from "@/components/ui/theme-selector"
import { usePreference } from "@/lib/preference"
import { themePreference } from "@/lib/theme"

// Miniatures of this app's own light and dark colours from globals.css.
const LIGHT = { sidebar: "#e6edf2", panel: "#ffffff", border: "#d3dde6", strong: "#5bc0be", muted: "#cfe6e7", tile: "#f3f7f9" }
const DARK = { sidebar: "#0b132b", panel: "#1c2541", border: "#2c3a58", strong: "#5bc0be", muted: "#3a506b", tile: "#232e4d" }

const THEMES: ThemeOption[] = [
  { value: "light", label: "Terang", colors: LIGHT },
  { value: "dark", label: "Gelap", colors: DARK },
  { value: "system", label: "Otomatis", colors: { ...LIGHT, sidebar: DARK.sidebar, muted: "#3a506b" } },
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

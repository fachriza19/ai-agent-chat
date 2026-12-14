"use client"

import { ThemeSelector } from "@/components/ui/theme-selector"
import { useLanguage } from "@/lib/i18n-client"
import { usePreference } from "@/lib/preference"
import { themePreference } from "@/lib/theme"

// Miniatures of this app's own light and dark colours from globals.css.
const LIGHT = { sidebar: "#ebebed", panel: "#ffffff", border: "#dcdde0", strong: "#2e7d32", muted: "#dfe0e3", tile: "#f4f4f5" }
const DARK = { sidebar: "#1e1f23", panel: "#24252b", border: "#313338", strong: "#5fbf4f", muted: "#4b4d50", tile: "#18191c" }

const THEMES = [
  { value: "light", label: "theme.light", colors: LIGHT },
  { value: "dark", label: "theme.dark", colors: DARK },
  { value: "system", label: "theme.system", colors: { ...LIGHT, sidebar: DARK.sidebar, muted: "#4b4d50" } },
] as const

export function ThemePicker() {
  const { t } = useLanguage()
  return (
    <ThemeSelector
      themes={THEMES.map(({ value, label, colors }) => ({ value, colors, label: t(label) }))}
      value={usePreference(themePreference) ?? "system"}
      onChange={themePreference.set}
      aria-label={t("theme.aria")}
      className="gap-4 p-2 *:gap-2"
    />
  )
}

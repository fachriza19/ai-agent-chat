export const THEME_KEY = "ai-agent-chat:theme"

/**
 * Runs in <head> before the first paint, so a dark page never flashes white. Keep the
 * rule in sync with applyTheme in theme.ts: anything but "dark" or "light" follows the OS.
 */
export const themeScript = `(function () {
  var theme = null
  try { theme = localStorage.getItem(${JSON.stringify(THEME_KEY)}) } catch (e) {}
  var dark = theme === "dark" || (theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches)
  document.documentElement.classList.toggle("dark", dark)
  document.documentElement.classList.toggle("light", !dark)
})()`

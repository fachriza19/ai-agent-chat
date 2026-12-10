import { useSyncExternalStore } from "react"

import { isInAppBrowser, isIos } from "@/lib/install-platform"
import { createPreference, usePreference } from "@/lib/preference"

/** Chrome's install prompt. Not in the DOM types, because only Chromium has it. */
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> }

const hintPreference = createPreference("ai-agent-chat:install-hint")

// Chrome may offer the prompt before React has started, so it is caught as soon as this module loads.
let deferredPrompt: InstallPromptEvent | null = null
const promptListeners = new Set<() => void>()
const notifyPrompt = () => promptListeners.forEach((listener) => listener())
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    // Keeps Chrome's own mini bar away; the banner offers the same thing in the app's words.
    event.preventDefault()
    deferredPrompt = event as InstallPromptEvent
    notifyPrompt()
  })
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null
    notifyPrompt()
  })
}

function subscribePrompt(listener: () => void) {
  promptListeners.add(listener)
  return () => promptListeners.delete(listener)
}

const STANDALONE = "(display-mode: standalone)"

function subscribeStandalone(listener: () => void) {
  const query = window.matchMedia(STANDALONE)
  query.addEventListener("change", listener)
  return () => query.removeEventListener("change", listener)
}

/** Opened from the home screen. iOS reports it on navigator, older iOS only there. */
function isStandalone() {
  return window.matchMedia(STANDALONE).matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

type Platform = { ios: boolean; inApp: boolean; touch: boolean }
let platform: Platform | undefined
// Fixed for the visit, so it is read once and the same object is returned each time.
function getPlatform(): Platform {
  platform ??= {
    ios: isIos(navigator.userAgent, navigator.maxTouchPoints),
    inApp: isInAppBrowser(navigator.userAgent),
    touch: window.matchMedia("(pointer: coarse)").matches,
  }
  return platform
}
const SERVER_PLATFORM: Platform = { ios: false, inApp: false, touch: false }
const noSubscribe = () => () => {}

export type Install = {
  /** "steps" on iOS, where only the Share menu installs; "prompt" where Chrome can show its own dialog. */
  method: "steps" | "prompt" | null
  /** The page is inside another app's browser, which cannot install. */
  inApp: boolean
  /** Shown on the empty chat until it is closed. */
  showBanner: boolean
  dismissBanner: () => void
  /** Opens Chrome's dialog. Resolves once the user has answered it. */
  prompt: () => Promise<void>
}

/** How this phone can put the app on its home screen, if it can and has not already. */
export function useInstall(): Install {
  // The server renders as if installed, so nothing appears until the browser has said otherwise.
  const standalone = useSyncExternalStore(subscribeStandalone, isStandalone, () => true)
  const { ios, inApp, touch } = useSyncExternalStore(noSubscribe, getPlatform, () => SERVER_PLATFORM)
  const canPrompt = useSyncExternalStore(subscribePrompt, () => deferredPrompt !== null, () => false)
  const dismissed = usePreference(hintPreference) === "dismissed"

  const method = standalone || !touch ? null : ios ? "steps" : canPrompt ? "prompt" : null
  return {
    method,
    inApp,
    showBanner: method !== null && !dismissed,
    dismissBanner: () => hintPreference.set("dismissed"),
    prompt: async () => {
      const event = deferredPrompt
      if (!event) return
      await event.prompt()
      // Chrome allows one prompt per event; a new one arrives if the user may be asked again.
      deferredPrompt = null
      notifyPrompt()
      if ((await event.userChoice).outcome === "accepted") hintPreference.set("dismissed")
    },
  }
}

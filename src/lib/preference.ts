import { useSyncExternalStore } from "react"

/** A string setting kept in localStorage and shared between tabs. Null until it is set. */
export function createPreference(key: string, onChange?: () => void) {
  const listeners = new Set<() => void>()
  // Holds the choice for this visit when storage is blocked or full.
  let unsaved: string | null = null

  function get(): string | null {
    try {
      return unsaved ?? localStorage.getItem(key)
    } catch {
      return unsaved
    }
  }

  function notify() {
    onChange?.()
    for (const listener of listeners) listener()
  }

  function set(value: string) {
    try {
      localStorage.setItem(key, value)
      unsaved = null
    } catch {
      unsaved = value
    }
    notify()
  }

  function onStorage(event: StorageEvent) {
    if (event.key === key || event.key === null) notify()
  }

  function subscribe(listener: () => void) {
    if (listeners.size === 0) window.addEventListener("storage", onStorage)
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
      if (listeners.size === 0) window.removeEventListener("storage", onStorage)
    }
  }

  return { get, set, subscribe }
}

export function usePreference(preference: ReturnType<typeof createPreference>) {
  return useSyncExternalStore(preference.subscribe, preference.get, () => null)
}

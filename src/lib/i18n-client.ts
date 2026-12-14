"use client"

import { useCallback } from "react"

import { DEFAULT_LANGUAGE, translate, type Language, type MessageKey } from "./i18n.ts"
import { createPreference, usePreference } from "./preference.ts"

export const languagePreference = createPreference("fala.language")

/** For code outside React, such as lib errors raised while a message is prepared. */
export function currentLanguage(): Language {
  return (languagePreference.get() as Language | null) ?? DEFAULT_LANGUAGE
}

/** Message for code outside React. Reads the language at the moment of the call. */
export function msg(key: MessageKey, vars?: Record<string, string | number>): string {
  return translate(currentLanguage(), key, vars)
}

/** The app language and its translator. Re-renders when the language changes, also across tabs. */
export function useLanguage() {
  const stored = usePreference(languagePreference)
  const lang = (stored as Language | null) ?? DEFAULT_LANGUAGE
  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => translate(lang, key, vars),
    [lang]
  )
  return { lang, t, setLang: languagePreference.set as (lang: Language) => void }
}

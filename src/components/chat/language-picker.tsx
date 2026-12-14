"use client"

import { useEffect } from "react"

import { LanguagesIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import type { Language } from "@/lib/i18n"
import { useLanguage } from "@/lib/i18n-client"

const CHOICES: Language[] = ["en", "id"]

/** The language button: English and Indonesian, English first as the default. */
export function LanguagePicker() {
  const { lang, setLang, t } = useLanguage()

  // The document language follows the choice, for screen readers and the browser's translate offer.
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  return (
    <div className="flex items-center gap-2 px-0 py-2">
      <LanguagesIcon className="size-4 shrink-0 text-muted-foreground" />
      <span className="text-sm text-muted-foreground">{t("lang.label")}</span>
      <span className="ml-auto flex rounded-lg border border-sidebar-border p-0.5">
        {CHOICES.map((code) => (
          <button
            key={code}
            type="button"
            aria-pressed={lang === code}
            aria-label={code === "en" ? "English" : "Bahasa Indonesia"}
            onClick={() => setLang(code)}
            className={cn(
              "rounded-md px-2.5 py-1 text-xs font-semibold uppercase outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              lang === code ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {code}
          </button>
        ))}
      </span>
    </div>
  )
}

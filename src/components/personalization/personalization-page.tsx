"use client"

import { ArrowLeftIcon, CheckIcon, ShieldCheckIcon } from "lucide-react"
import Link from "next/link"
import { useId, useState, type FormEvent } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toaster"
import { ExamplesDialog } from "@/components/personalization/examples-dialog"
import { MAX_ABOUT_CHARS, MAX_INSTRUCTIONS_CHARS, MAX_NICKNAME_CHARS } from "@/lib/chat-protocol"
import { INSTRUCTION_SLOTS, type PersonalizationSettings } from "@/lib/personalization"
import { savePersonalization, usePersonalization } from "@/lib/personalization-store"
import { numberLocale } from "@/lib/i18n"
import { useLanguage } from "@/lib/i18n-client"
import { cn } from "@/lib/utils"

function Counter({ value, max, lang }: { value: string; max: number; lang: ReturnType<typeof useLanguage>["lang"] }) {
  // Only shown near the limit, where it helps.
  if (value.length < max * 0.8) return null
  return (
    <span className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
      {value.length.toLocaleString(numberLocale(lang))}/{max.toLocaleString(numberLocale(lang))}
    </span>
  )
}

function Field({
  id,
  label,
  hint,
  value,
  max,
  lang,
  children,
}: {
  id: string
  label: string
  hint: string
  value: string
  max: number
  lang: ReturnType<typeof useLanguage>["lang"]
  children: React.ReactNode
}) {
  return (
    <div className="grid gap-2">
      <div className="flex items-end justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        <Counter value={value} max={max} lang={lang} />
      </div>
      {children}
      <p id={`${id}-hint`} className="text-xs text-pretty text-muted-foreground">
        {hint}
      </p>
    </div>
  )
}

function PersonalizationForm({
  initial,
  saved,
  setSaved,
}: {
  initial: PersonalizationSettings
  /** Kept by the page, because saving remounts this form. */
  saved: boolean
  setSaved: (saved: boolean) => void
}) {
  const { lang, t } = useLanguage()
  const id = useId()
  const [draft, setDraft] = useState(initial)
  // The slots are an array, so reference equality cannot tell them apart.
  const dirty =
    draft.enabled !== initial.enabled ||
    draft.nickname !== initial.nickname ||
    draft.about !== initial.about ||
    draft.activeSlot !== initial.activeSlot ||
    draft.instructionSlots.some((slot, index) => slot !== initial.instructionSlots[index])

  function update<K extends keyof PersonalizationSettings>(key: K, value: PersonalizationSettings[K]) {
    setDraft((current) => ({ ...current, [key]: value }))
    setSaved(false)
  }

  /** Picking a set with text applies it right away and saves the whole form; an empty set is only for editing. */
  function selectSet(index: number) {
    if (index === draft.activeSlot) return
    update("activeSlot", index)
    if (draft.instructionSlots[index].trim()) {
      savePersonalization({ ...draft, activeSlot: index })
      setSaved(true)
      toast.success(t("personalization.setInUse", { n: index + 1 }))
    }
  }

  function updateSlot(index: number, value: string) {
    setDraft((current) => ({
      ...current,
      instructionSlots: current.instructionSlots.map((slot, at) => (at === index ? value : slot)) as PersonalizationSettings["instructionSlots"],
    }))
    setSaved(false)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    savePersonalization(draft)
    setSaved(true)
    toast.success(t("personalization.savedToast"))
  }

  function cancel() {
    setDraft({ ...initial })
    setSaved(false)
  }

  return (
    <form onSubmit={submit} className="mt-8 grid gap-6 rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="grid gap-1">
          <Label htmlFor={`${id}-enabled`}>{t("personalization.use")}</Label>
          <p className="text-xs text-pretty text-muted-foreground">{t("personalization.useHint")}</p>
        </div>
        <Switch id={`${id}-enabled`} checked={draft.enabled} onCheckedChange={(value) => update("enabled", value)} />
      </div>

      <fieldset disabled={!draft.enabled} className="grid gap-6 disabled:opacity-60">
        <Field
          id={`${id}-nickname`}
          label={t("personalization.nickname")}
          hint={t("personalization.nicknameHint")}
          value={draft.nickname}
          max={MAX_NICKNAME_CHARS}
          lang={lang}
        >
          <Input
            id={`${id}-nickname`}
            value={draft.nickname}
            maxLength={MAX_NICKNAME_CHARS}
            autoComplete="nickname"
            placeholder={t("personalization.nicknamePlaceholder")}
            aria-describedby={`${id}-nickname-hint`}
            onChange={(event) => update("nickname", event.target.value)}
          />
        </Field>

        <Field
          id={`${id}-about`}
          label={t("personalization.about")}
          hint={t("personalization.aboutHint")}
          value={draft.about}
          max={MAX_ABOUT_CHARS}
          lang={lang}
        >
          <Textarea
            id={`${id}-about`}
            value={draft.about}
            maxLength={MAX_ABOUT_CHARS}
            className="max-h-60"
            placeholder={t("personalization.aboutPlaceholder")}
            aria-describedby={`${id}-about-hint`}
            onChange={(event) => update("about", event.target.value)}
          />
        </Field>

        <Field
          id={`${id}-instructions`}
          label={t("personalization.instructions")}
          hint={t("personalization.instructionsHint")}
          value={draft.instructionSlots[draft.activeSlot]}
          max={MAX_INSTRUCTIONS_CHARS}
          lang={lang}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div role="group" aria-label={t("personalization.instructions")} className="flex gap-1">
                {Array.from({ length: INSTRUCTION_SLOTS }, (_, index) => (
                  <button
                    key={index}
                    type="button"
                    aria-pressed={draft.activeSlot === index}
                    aria-label={`${t("personalization.instructions")} ${index + 1}`}
                    onClick={() => selectSet(index)}
                    className={cn(
                      "grid size-7 place-items-center rounded-md border text-xs tabular-nums outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      draft.activeSlot === index ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {index + 1}
                  </button>
                ))}
              </div>
              {/* Shows the set that is actually applied, i.e. saved with text, not the draft. */}
              {initial.instructionSlots[initial.activeSlot] && (
                <span className="flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium tabular-nums text-primary">
                  <CheckIcon className="size-3" aria-hidden />
                  {t("personalization.inUse")} {initial.activeSlot + 1}
                </span>
              )}
            </div>
            <ExamplesDialog />
          </div>
          <Textarea
            id={`${id}-instructions`}
            value={draft.instructionSlots[draft.activeSlot]}
            maxLength={MAX_INSTRUCTIONS_CHARS}
            className="max-h-60"
            placeholder={t("personalization.instructionsPlaceholder")}
            aria-describedby={`${id}-instructions-hint`}
            onChange={(event) => updateSlot(draft.activeSlot, event.target.value)}
          />
        </Field>
      </fieldset>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {saved && !dirty && (
          <span className="mr-auto flex items-center gap-1.5 text-sm text-muted-foreground" role="status">
            <CheckIcon className="size-4 text-primary" aria-hidden />
            {t("personalization.saved")}
          </span>
        )}
        <Button type="button" variant="ghost" onClick={cancel} disabled={!dirty}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" disabled={!dirty}>
          {t("common.save")}
        </Button>
      </div>
    </form>
  )
}

export function PersonalizationPage() {
  const { t } = useLanguage()
  const { raw, settings } = usePersonalization()
  const [saved, setSaved] = useState(false)

  return (
    <div className="min-h-dvh pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">
      <div className="mx-auto max-w-2xl px-4 py-6 sm:py-10">
        <Button asChild variant="ghost" size="sm" className="-ml-2.5 text-muted-foreground">
          <Link href="/">
            <ArrowLeftIcon />
            {t("common.back")}
          </Link>
        </Button>

        <h1 className="mt-4 text-2xl font-semibold tracking-tight">{t("personalization.title")}</h1>
        <p className="mt-1.5 max-w-prose text-pretty text-muted-foreground">{t("personalization.subtitle")}</p>

        {/* Remounts when the saved value arrives after hydration or changes in another tab. */}
        <PersonalizationForm key={raw ?? ""} initial={settings} saved={saved} setSaved={setSaved} />

        <p className="mt-8 flex gap-2 text-xs text-pretty text-muted-foreground">
          <ShieldCheckIcon className="size-4 shrink-0" aria-hidden />
          {t("personalization.privacy")}
        </p>
      </div>
    </div>
  )
}

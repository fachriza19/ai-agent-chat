"use client"

import { CircleHelpIcon, DownloadIcon, LoaderCircleIcon, PlusIcon, SearchIcon, XIcon } from "lucide-react"
import { useId, useState, type FormEvent } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PasswordInput } from "@/components/ui/password-input"
import { Switch } from "@/components/ui/switch"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { ChatError, ProviderModelsResponse } from "@/lib/chat-protocol"
import { PRESETS, splitModelIds, type CustomModel, type CustomProvider } from "@/lib/custom-providers"
import { errorMessage, type MessageKey } from "@/lib/i18n"
import { useLanguage } from "@/lib/i18n-client"

/** Long lists, such as OpenRouter's, are filtered before they are shown. */
const MAX_SHOWN = 100

const FLAGS = [
  { key: "vision", label: "providerForm.flag.vision" },
  { key: "thinking", label: "providerForm.flag.thinking" },
  { key: "tools", label: "providerForm.flag.tools" },
] as const satisfies readonly { key: "vision" | "thinking" | "tools"; label: MessageKey }[]

const newModel = (id: string): CustomModel => ({ id, vision: false, thinking: false, tools: true })

function checkForm(name: string, baseURL: string, apiKey: string, models: CustomModel[]): MessageKey | null {
  if (!name.trim()) return "providerForm.error.name"
  try {
    if (!/^https?:$/.test(new URL(baseURL.trim()).protocol)) throw new Error()
  } catch {
    return "providerForm.error.url"
  }
  if (!apiKey.trim()) return "providerForm.error.key"
  if (models.length === 0) return "providerForm.error.models"
  return null
}

export function ProviderForm({
  initial,
  onSave,
  onCancel,
}: {
  initial?: CustomProvider
  onSave: (provider: CustomProvider) => void
  onCancel: () => void
}) {
  const { lang, t } = useLanguage()
  const id = useId()
  const [name, setName] = useState(initial?.name ?? "")
  const [baseURL, setBaseURL] = useState(initial?.baseURL ?? "")
  const [apiKey, setApiKey] = useState(initial?.apiKey ?? "")
  const [models, setModels] = useState<CustomModel[]>(initial?.models ?? [])
  const [available, setAvailable] = useState<string[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [filter, setFilter] = useState("")
  const [manual, setManual] = useState("")
  const [manualNote, setManualNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [listError, setListError] = useState<string | null>(null)

  const chosen = new Set(models.map((model) => model.id))
  const matches = (available ?? []).filter((model) => model.toLowerCase().includes(filter.trim().toLowerCase()))

  function applyPreset(preset: (typeof PRESETS)[number]) {
    setBaseURL(preset.baseURL)
    // Keep a name the user typed, but follow the preset otherwise.
    if (!name.trim() || PRESETS.some((item) => item.name === name)) setName(preset.name)
    setAvailable(null)
  }

  function toggleModel(modelId: string) {
    setModels((current) =>
      current.some((model) => model.id === modelId)
        ? current.filter((model) => model.id !== modelId)
        : [...current, newModel(modelId)]
    )
  }

  const allMatchesChosen = matches.length > 0 && matches.every((modelId) => chosen.has(modelId))
  const someMatchesChosen = matches.some((modelId) => chosen.has(modelId))

  /** Chooses every model that the search shows, or clears them when all are already chosen. */
  function toggleAllMatches() {
    if (allMatchesChosen) {
      const shown = new Set(matches)
      setModels((current) => current.filter((model) => !shown.has(model.id)))
    } else {
      setModels((current) => [...current, ...matches.filter((modelId) => !chosen.has(modelId)).map(newModel)])
    }
  }

  function addManual() {
    const ids = splitModelIds(manual)
    if (ids.length === 0) return
    const fresh = ids.filter((modelId) => !chosen.has(modelId))
    if (fresh.length > 0) setModels((current) => [...current, ...fresh.map(newModel)])
    const skipped = ids.length - fresh.length
    setManualNote(
      ids.length === 1 && fresh.length === 1
        ? null
        : [
            fresh.length > 0 && t("providerForm.added", { n: fresh.length }),
            skipped > 0 && t("providerForm.duplicates", { n: skipped }),
          ]
            .filter(Boolean)
            .join(" ")
    )
    setManual("")
  }

  function setFlagForAll(key: (typeof FLAGS)[number]["key"], value: boolean) {
    setModels((current) => current.map((model) => ({ ...model, [key]: value })))
  }

  function setFlag(modelId: string, key: (typeof FLAGS)[number]["key"], value: boolean) {
    setModels((current) => current.map((model) => (model.id === modelId ? { ...model, [key]: value } : model)))
  }

  async function loadModels() {
    setLoading(true)
    setListError(null)
    try {
      const response = await fetch("/api/providers/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseURL: baseURL.trim(), apiKey: apiKey.trim() }),
      })
      const body: ProviderModelsResponse | { error: ChatError } = await response.json()
      if ("error" in body) setListError(errorMessage(body.error, lang))
      else if (body.models.length === 0) setListError(t("providerForm.listEmpty"))
      else setAvailable(body.models)
    } catch {
      setListError(t("providerForm.error.connection"))
    } finally {
      setLoading(false)
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const problem = checkForm(name, baseURL, apiKey, models)
    setError(problem && t(problem))
    if (problem) return
    onSave({
      id: initial?.id ?? crypto.randomUUID(),
      name: name.trim(),
      baseURL: baseURL.trim().replace(/\/+$/, ""),
      apiKey: apiKey.trim(),
      models,
    })
  }

  const canList = baseURL.trim() !== "" && apiKey.trim() !== "" && !loading

  return (
    <form onSubmit={submit} className="rounded-2xl border bg-card p-4 shadow-xs sm:p-5" aria-label={initial ? t("providerForm.edit", { name: initial.name }) : t("providerForm.new")}>
      <h2 className="font-medium">{initial ? t("providerForm.edit", { name: initial.name }) : t("providerForm.new")}</h2>

      <fieldset className="mt-4">
        <legend className="text-sm text-muted-foreground">{t("providerForm.quickPick")}</legend>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {PRESETS.map((preset) => (
            <Button
              key={preset.name}
              type="button"
              size="sm"
              variant="outline"
              aria-pressed={baseURL === preset.baseURL}
              className="aria-pressed:border-primary aria-pressed:bg-primary/10"
              onClick={() => applyPreset(preset)}
            >
              {preset.name}
            </Button>
          ))}
        </div>
      </fieldset>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor={`${id}-name`}>{t("providerForm.name")}</Label>
          <Input id={`${id}-name`} value={name} onChange={(event) => setName(event.target.value)} placeholder="OpenAI" maxLength={60} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={`${id}-url`}>{t("providerForm.baseURL")}</Label>
          <Input
            id={`${id}-url`}
            type="url"
            inputMode="url"
            value={baseURL}
            onChange={(event) => {
              setBaseURL(event.target.value)
              setAvailable(null)
            }}
            placeholder="https://api.openai.com/v1"
            spellCheck={false}
          />
        </div>
        <div className="grid gap-1.5 sm:col-span-2">
          <Label htmlFor={`${id}-key`}>{t("providerForm.apiKey")}</Label>
          <PasswordInput
            id={`${id}-key`}
            value={apiKey}
            onChange={setApiKey}
            strength={false}
            autoComplete="off"
            placeholder="sk-…"
            toggleLabel={t("providerForm.showKey")}
            className="max-w-none"
          />
        </div>
      </div>

      <section className="mt-6" aria-labelledby={`${id}-models`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <h3 id={`${id}-models`} className="text-sm font-medium">
              {t("providerForm.models")} {models.length > 0 && <span className="text-muted-foreground">({models.length})</span>}
            </h3>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button type="button" variant="ghost" size="icon-xs" aria-label={t("providerForm.helpAria")} className="text-muted-foreground">
                  <CircleHelpIcon />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="block max-w-72 leading-relaxed">
                <p className="font-medium">{t("providerForm.helpTitle")}</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  <li>{t("providerForm.help.fetch")}</li>
                  <li>{t("providerForm.help.manual")}</li>
                  <li>{t("providerForm.help.paste")}</li>
                  <li>{t("providerForm.help.enter")}</li>
                  <li>{t("providerForm.help.skip")}</li>
                  <li>{t("providerForm.help.flags")}</li>
                </ul>
              </TooltipContent>
            </Tooltip>
          </div>
          <Button type="button" size="sm" variant="outline" disabled={!canList} onClick={() => void loadModels()}>
            {loading ? <LoaderCircleIcon className="animate-spin" /> : <DownloadIcon />}
            {t("providerForm.fetch")}
          </Button>
        </div>
        {listError && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {listError}
          </p>
        )}

        {available && (
          <div className="mt-3 rounded-xl border bg-background">
            <div className="flex items-center gap-2 border-b px-3">
              <SearchIcon className="size-4 text-muted-foreground" aria-hidden />
              <input
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                placeholder={t("providerForm.searchIn", { n: available.length })}
                aria-label={t("providerForm.searchAria")}
                className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
            </div>
            {matches.length > 0 && (
              <label className="flex cursor-pointer items-center gap-2.5 border-b px-3.5 py-2 text-sm font-medium hover:bg-muted">
                <input
                  type="checkbox"
                  checked={allMatchesChosen}
                  ref={(box) => {
                    if (box) box.indeterminate = someMatchesChosen && !allMatchesChosen
                  }}
                  onChange={toggleAllMatches}
                  className="size-4 accent-primary"
                />
                {filter.trim() ? t("providerForm.selectAllResults") : t("providerForm.selectAll")}
                <span className="text-muted-foreground">({matches.length})</span>
              </label>
            )}
            <ul className="max-h-56 overflow-y-auto p-1">
              {matches.slice(0, MAX_SHOWN).map((modelId) => (
                <li key={modelId}>
                  <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm hover:bg-muted">
                    <input
                      type="checkbox"
                      checked={chosen.has(modelId)}
                      onChange={() => toggleModel(modelId)}
                      className="size-4 accent-primary"
                    />
                    <span className="min-w-0 truncate font-mono text-[0.8rem]">{modelId}</span>
                  </label>
                </li>
              ))}
              {matches.length === 0 && <li className="px-2.5 py-2 text-sm text-muted-foreground">{t("providerForm.noMatch")}</li>}
              {matches.length > MAX_SHOWN && (
                <li className="px-2.5 py-2 text-xs text-muted-foreground">
                  {t("providerForm.moreLeft", { n: matches.length - MAX_SHOWN })}
                </li>
              )}
            </ul>
          </div>
        )}

        <div className="mt-3 flex items-start gap-2">
          <textarea
            value={manual}
            onChange={(event) => {
              setManual(event.target.value)
              setManualNote(null)
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault()
                addManual()
              }
            }}
            rows={1}
            placeholder={t("providerForm.manualPlaceholder")}
            aria-label={t("providerForm.manualAria")}
            aria-describedby={`${id}-manual-hint`}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            className="field-sizing-content max-h-40 min-h-8 w-full min-w-0 resize-none rounded-lg border border-input bg-transparent px-2.5 py-1.5 font-mono text-base outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:min-h-11 pointer-coarse:py-2.5 md:text-[0.8rem] dark:bg-input/30"
          />
          <Button type="button" variant="outline" disabled={!manual.trim()} onClick={addManual} className="shrink-0">
            <PlusIcon />
            {t("providerForm.add")}
          </Button>
        </div>
        <p id={`${id}-manual-hint`} className="mt-1.5 text-xs text-muted-foreground" aria-live="polite">
          {manualNote ?? t("providerForm.manualHint")}
        </p>

        {models.length > 0 && (
          <ul className="mt-3 divide-y rounded-xl border">
            {models.length > 1 && (
              <li className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-muted/40 px-3 py-2.5">
                <span className="min-w-0 flex-1 basis-40 text-xs font-medium">{t("providerForm.allModels", { n: models.length })}</span>
                <div className="flex items-center gap-3.5">
                  {FLAGS.map((flag) => {
                    const on = models.filter((model) => model[flag.key]).length
                    return (
                      <label key={flag.key} className="flex items-center gap-1.5 text-xs font-medium">
                        <Switch
                          size="sm"
                          checked={on === models.length}
                          onCheckedChange={(value) => setFlagForAll(flag.key, value)}
                          aria-label={t("providerForm.flagForAll", { flag: t(flag.label) })}
                          title={on > 0 && on < models.length ? t("providerForm.onCount", { n: on, m: models.length }) : undefined}
                        />
                        {t(flag.label)}
                      </label>
                    )
                  })}
                  <span className="size-6 shrink-0" aria-hidden />
                </div>
              </li>
            )}
            {models.map((model) => (
              <li key={model.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5">
                <span className="min-w-0 flex-1 basis-40 truncate font-mono text-[0.8rem]" title={model.id}>
                  {model.id}
                </span>
                <div className="flex items-center gap-3.5">
                  {FLAGS.map((flag) => (
                    <label key={flag.key} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Switch
                        size="sm"
                        checked={model[flag.key]}
                        onCheckedChange={(value) => setFlag(model.id, flag.key, value)}
                      />
                      {t(flag.label)}
                    </label>
                  ))}
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    aria-label={t("providerForm.removeModel", { id: model.id })}
                    onClick={() => toggleModel(model.id)}
                  >
                    <XIcon />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs text-muted-foreground">{t("providerForm.flagsNote")}</p>
      </section>

      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="mt-5 flex justify-end gap-2 border-t pt-4">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        <Button type="submit">{initial ? t("providerForm.saveChanges") : t("providerForm.saveProvider")}</Button>
      </div>
    </form>
  )
}

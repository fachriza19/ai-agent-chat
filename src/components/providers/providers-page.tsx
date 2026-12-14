"use client"

import { ArrowLeftIcon, PencilIcon, PlusIcon, ShieldCheckIcon } from "lucide-react"
import Link from "next/link"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { DeleteButton } from "@/components/ui/delete-button"
import { maskKey, type CustomProvider } from "@/lib/custom-providers"
import { useLanguage } from "@/lib/i18n-client"
import { saveProviders, useProviders } from "@/lib/providers"
import { toast } from "@/components/ui/toaster"

import { ProviderForm } from "./provider-form"

function hostOf(baseURL: string) {
  try {
    return new URL(baseURL).host
  } catch {
    return baseURL
  }
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[0.7rem] text-muted-foreground">{children}</span>
}

function DefaultProviderCard() {
  const { t } = useLanguage()
  return (
    <article className="rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <h2 className="font-medium">Aria Router</h2>
        <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary">{t("providers.defaultBadge")}</span>
      </div>
      <p className="mt-1 text-sm text-pretty text-muted-foreground">
        Diatur di server lewat <code className="font-mono text-[0.8rem]">ARIA_ROUTER_*</code> dan{" "}
        <code className="font-mono text-[0.8rem]">ALLOWED_MODELS</code>. {t("providers.defaultTail")}
      </p>
    </article>
  )
}

function ProviderCard({
  provider,
  onEdit,
  onDelete,
}: {
  provider: CustomProvider
  onEdit: () => void
  onDelete: () => void
}) {
  const { t } = useLanguage()
  return (
    <article className="rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-medium">{provider.name}</h2>
          <p className="mt-0.5 truncate text-sm text-muted-foreground">
            {hostOf(provider.baseURL)} · <span className="font-mono text-[0.8rem]">{maskKey(provider.apiKey)}</span>
          </p>
        </div>
        <Button variant="ghost" size="icon-lg" aria-label={t("providers.edit", { name: provider.name })} onClick={onEdit}>
          <PencilIcon />
        </Button>
        {/* DeleteButton is 48px tall by design; zoom fits it to the row. */}
        <DeleteButton label={t("providers.delete", { name: provider.name })} onConfirm={onDelete} className="shrink-0 bg-transparent [zoom:0.75]" />
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {provider.models.map((model) => (
          <Chip key={model.id}>{model.id}</Chip>
        ))}
      </div>
    </article>
  )
}

/** Editing is one provider at a time: its id, `new`, or nothing. */
type Editing = string | "new" | null

export function ProvidersPage() {
  const { t } = useLanguage()
  const providers = useProviders()
  const [editing, setEditing] = useState<Editing>(null)

  function save(provider: CustomProvider) {
    const exists = providers.some((item) => item.id === provider.id)
    saveProviders(exists ? providers.map((item) => (item.id === provider.id ? provider : item)) : [...providers, provider])
    setEditing(null)
    toast("success", t("providers.savedToast"))
  }

  return (
    <div className="min-h-dvh pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">
      <div className="mx-auto max-w-2xl px-4 py-6 sm:py-10">
        <Button asChild variant="ghost" size="sm" className="-ml-2.5 text-muted-foreground">
          <Link href="/">
            <ArrowLeftIcon />
            {t("common.back")}
          </Link>
        </Button>

        <h1 className="mt-4 text-2xl font-semibold tracking-tight">{t("providers.title")}</h1>
        <p className="mt-1.5 max-w-prose text-pretty text-muted-foreground">{t("providers.subtitle")}</p>

        <div className="mt-8 grid gap-3">
          <DefaultProviderCard />
          {providers.map((provider) =>
            editing === provider.id ? (
              <ProviderForm key={provider.id} initial={provider} onSave={save} onCancel={() => setEditing(null)} />
            ) : (
              <ProviderCard
                key={provider.id}
                provider={provider}
                onEdit={() => setEditing(provider.id)}
                onDelete={() => {
                  saveProviders(providers.filter((item) => item.id !== provider.id))
                  toast("success", t("providers.deletedToast"))
                }}
              />
            )
          )}
          {editing === "new" ? (
            <ProviderForm onSave={save} onCancel={() => setEditing(null)} />
          ) : (
            <Button variant="outline" size="lg" className="h-12 border-dashed bg-transparent" onClick={() => setEditing("new")}>
              <PlusIcon />
              {t("providers.add")}
            </Button>
          )}
        </div>

        <p className="mt-8 flex gap-2 text-xs text-pretty text-muted-foreground">
          <ShieldCheckIcon className="size-4 shrink-0" aria-hidden />
          {t("providers.privacy")}
        </p>
      </div>
    </div>
  )
}

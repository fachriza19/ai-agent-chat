"use client"

import { ArrowLeftIcon, CheckIcon, ShieldCheckIcon } from "lucide-react"
import Link from "next/link"
import { useId, useState, type FormEvent } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { MAX_ABOUT_CHARS, MAX_INSTRUCTIONS_CHARS, MAX_NICKNAME_CHARS } from "@/lib/chat-protocol"
import { EMPTY_PERSONALIZATION, type PersonalizationSettings } from "@/lib/personalization"
import { savePersonalization, usePersonalization } from "@/lib/personalization-store"

function Counter({ value, max }: { value: string; max: number }) {
  // Only shown near the limit, where it helps.
  if (value.length < max * 0.8) return null
  return (
    <span className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
      {value.length.toLocaleString("id-ID")}/{max.toLocaleString("id-ID")}
    </span>
  )
}

function Field({
  id,
  label,
  hint,
  value,
  max,
  children,
}: {
  id: string
  label: string
  hint: string
  value: string
  max: number
  children: React.ReactNode
}) {
  return (
    <div className="grid gap-2">
      <div className="flex items-end justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        <Counter value={value} max={max} />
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
  const id = useId()
  const [draft, setDraft] = useState(initial)
  const dirty = (Object.keys(draft) as (keyof PersonalizationSettings)[]).some((key) => draft[key] !== initial[key])

  function update<K extends keyof PersonalizationSettings>(key: K, value: PersonalizationSettings[K]) {
    setDraft((current) => ({ ...current, [key]: value }))
    setSaved(false)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    savePersonalization(draft)
    setSaved(true)
  }

  function clear() {
    setDraft({ ...EMPTY_PERSONALIZATION, enabled: draft.enabled })
    setSaved(false)
  }

  const empty = !draft.nickname && !draft.about && !draft.instructions

  return (
    <form onSubmit={submit} className="mt-8 grid gap-6 rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="grid gap-1">
          <Label htmlFor={`${id}-enabled`}>Pakai personalisasi</Label>
          <p className="text-xs text-pretty text-muted-foreground">
            Berlaku untuk pesan berikutnya di semua percakapan. Matikan untuk menyimpan isinya tanpa dipakai.
          </p>
        </div>
        <Switch id={`${id}-enabled`} checked={draft.enabled} onCheckedChange={(value) => update("enabled", value)} />
      </div>

      <fieldset disabled={!draft.enabled} className="grid gap-6 disabled:opacity-60">
        <Field
          id={`${id}-nickname`}
          label="Asisten memanggil Anda"
          hint="Nama atau sapaan, misalnya Rizal, Kak Ana, atau Pak Budi."
          value={draft.nickname}
          max={MAX_NICKNAME_CHARS}
        >
          <Input
            id={`${id}-nickname`}
            value={draft.nickname}
            maxLength={MAX_NICKNAME_CHARS}
            autoComplete="nickname"
            placeholder="Nama panggilan"
            aria-describedby={`${id}-nickname-hint`}
            onChange={(event) => update("nickname", event.target.value)}
          />
        </Field>

        <Field
          id={`${id}-about`}
          label="Tentang Anda"
          hint="Pekerjaan, minat, atau hal lain yang membantu asisten memahami Anda."
          value={draft.about}
          max={MAX_ABOUT_CHARS}
        >
          <Textarea
            id={`${id}-about`}
            value={draft.about}
            maxLength={MAX_ABOUT_CHARS}
            className="max-h-60"
            placeholder="Contoh: Saya pengembang backend di Jakarta, sering memakai Go dan PostgreSQL."
            aria-describedby={`${id}-about-hint`}
            onChange={(event) => update("about", event.target.value)}
          />
        </Field>

        <Field
          id={`${id}-instructions`}
          label="Instruksi khusus"
          hint="Bahasa, nada, panjang, dan format jawaban. Aturan keamanan, alat, dan sitasi tetap berlaku."
          value={draft.instructions}
          max={MAX_INSTRUCTIONS_CHARS}
        >
          <Textarea
            id={`${id}-instructions`}
            value={draft.instructions}
            maxLength={MAX_INSTRUCTIONS_CHARS}
            className="max-h-60"
            placeholder="Contoh: Jawab singkat dan langsung ke inti. Pakai bahasa santai. Sertakan contoh kode bila relevan."
            aria-describedby={`${id}-instructions-hint`}
            onChange={(event) => update("instructions", event.target.value)}
          />
        </Field>
      </fieldset>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {saved && !dirty && (
          <span className="mr-auto flex items-center gap-1.5 text-sm text-muted-foreground" role="status">
            <CheckIcon className="size-4 text-primary" aria-hidden />
            Tersimpan
          </span>
        )}
        <Button type="button" variant="ghost" onClick={clear} disabled={empty}>
          Kosongkan
        </Button>
        <Button type="submit" disabled={!dirty}>
          Simpan
        </Button>
      </div>
    </form>
  )
}

export function PersonalizationPage() {
  const { raw, settings } = usePersonalization()
  const [saved, setSaved] = useState(false)

  return (
    <div className="min-h-dvh pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">
      <div className="mx-auto max-w-2xl px-4 py-6 sm:py-10">
        <Button asChild variant="ghost" size="sm" className="-ml-2.5 text-muted-foreground">
          <Link href="/">
            <ArrowLeftIcon />
            Kembali ke obrolan
          </Link>
        </Button>

        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Personalisasi</h1>
        <p className="mt-1.5 max-w-prose text-pretty text-muted-foreground">
          Beri tahu asisten cara memanggil Anda dan cara menjawab yang Anda suka. Isinya ditambahkan ke instruksi sistem
          di setiap pesan.
        </p>

        {/* Remounts when the saved value arrives after hydration or changes in another tab. */}
        <PersonalizationForm key={raw ?? ""} initial={settings} saved={saved} setSaved={setSaved} />

        <p className="mt-8 flex gap-2 text-xs text-pretty text-muted-foreground">
          <ShieldCheckIcon className="size-4 shrink-0" aria-hidden />
          Disimpan hanya di browser ini dan dikirim ke penyedia model bersama setiap pesan. Jangan menulis kata sandi
          atau data rahasia di sini.
        </p>
      </div>
    </div>
  )
}

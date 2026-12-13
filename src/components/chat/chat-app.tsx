"use client"

import { MenuIcon, PlusIcon, ServerCogIcon, SmartphoneIcon, UserRoundPenIcon } from "lucide-react"
import Link from "next/link"
import { type ReactNode, useCallback, useMemo, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { conversationUsage, deleteConversation, retryReply, sendMessage, stopReply, useChatStore } from "@/lib/chat-store"
import type { PreparedImage } from "@/lib/image"
import { useInstall } from "@/lib/install"
import { useModels } from "@/lib/models"
import { requestPersonalization } from "@/lib/personalization"
import { usePersonalization } from "@/lib/personalization-store"
import { useSystemThemeSync } from "@/lib/theme"
import { useThinking } from "@/lib/thinking"
import { formatUsage, formatUsageShort } from "@/lib/usage"

import { AgentOrb } from "./agent-orb"
import { Composer } from "./composer"
import { ConversationList } from "./conversation-list"
import { InstallBanner, InstallSteps } from "./install-hint"
import { DOCK_CLASS, MessageList } from "./message-list"
import { ReceiptCard } from "./receipt-card"
import { ThemePicker } from "./theme-picker"
import { useReceiptScan } from "./use-receipt-scan"

// Everyday tasks anyone might bring, none of which needs a search key on the server.
const SUGGESTIONS = [
  { label: "Tulis", prompt: "Bantu tulis pesan izin tidak masuk kerja karena sakit, singkat dan sopan" },
  { label: "Jelaskan", prompt: "Jelaskan cara kerja inflasi dengan contoh sehari-hari" },
  { label: "Rencanakan", prompt: "Buat menu makan sehat seminggu dengan anggaran Rp300 ribu" },
  { label: "Hitung", prompt: "Hitung cicilan KPR Rp500 juta, bunga 7% per tahun, tenor 15 tahun" },
]

function EmptyState({ onSend, children }: { onSend: (content: string) => void; children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain [scrollbar-gutter:stable_both-edges]">
      <div className="m-auto flex flex-col items-center px-4 py-6 text-center sm:py-8">
        {/*
          Drawn at full size and shown smaller on phones and short screens, so the suggestions stay in view.
          A phone on its side has room for the heading and the suggestions only.
        */}
        <AgentOrb
          live
          size={184}
          className="size-32! sm:size-46! [@media(max-height:42rem)]:size-20! [@media(max-height:30rem)]:hidden!"
        />
        <h1 className="mt-6 text-2xl sm:mt-8 [@media(max-height:30rem)]:mt-0 font-semibold tracking-tight text-balance sm:text-3xl">
          Ada yang bisa dibantu?
        </h1>
        <p className="mt-2 max-w-sm text-pretty text-muted-foreground [@media(max-height:30rem)]:hidden">
          Saya bisa melihat gambar, membaca halaman web, berhitung, dan mengecek waktu.
        </p>
        {/* Two cards on phones, so the heading and the message box stay in view. */}
        <div className="mt-6 grid w-full max-w-xl gap-2 sm:grid-cols-2 [@media(max-height:30rem)]:mt-4">
          {SUGGESTIONS.map(({ label, prompt }) => (
            <button
              key={label}
              type="button"
              onClick={() => onSend(prompt)}
              className="flex flex-col gap-1 rounded-xl border border-border bg-card px-3.5 py-3 text-left transition-colors outline-none hover:border-primary/40 hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:nth-[n+3]:hidden"
            >
              <span className="font-mono text-[11px] font-medium tracking-wider text-primary uppercase">{label}</span>
              <span className="text-sm text-pretty text-muted-foreground">{prompt}</span>
            </button>
          ))}
        </div>
      </div>
      <div className={DOCK_CLASS}>{children}</div>
    </div>
  )
}

export function ChatApp() {
  const { conversations, phases, saveFailed } = useChatStore()
  const { models, selected: model, target, select: selectModel } = useModels()
  useSystemThemeSync()
  const [activeId, setActiveId] = useState<string | null>(null)
  const [thinking, setThinking] = useThinking(model?.id)
  const { settings: personalizationSettings } = usePersonalization()
  const personalization = useMemo(() => requestPersonalization(personalizationSettings), [personalizationSettings])
  const receipt = useReceiptScan()
  const [sheetOpen, setSheetOpen] = useState(false)
  const install = useInstall()
  const [installStepsOpen, setInstallStepsOpen] = useState(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // Undefined for a new chat, and when the open conversation was deleted in another tab.
  const conversation = conversations.find((item) => item.id === activeId)
  const phase = conversation && phases[conversation.id]
  const usage = conversation && conversationUsage(conversation)

  // Until the models have loaded, the server decides and reports what is not possible.
  const vision = model?.supportsVision ?? true
  const send = (content: string, images: PreparedImage[] = []) =>
    setActiveId(sendMessage(activeId, content, images, { thinking, ...target, vision, personalization }))
  const retry = useCallback(() => {
    if (activeId) retryReply(activeId, { thinking, ...target, vision, personalization })
  }, [activeId, thinking, target, vision, personalization])
  // Receipts are read by Aria Router only. With a model of the user's own, its default does it.
  const receiptModel = target.provider ? undefined : model?.id

  function showInstall() {
    setSheetOpen(false)
    if (install.method === "steps") setInstallStepsOpen(true)
    else void install.prompt()
  }

  function startNewChat() {
    setActiveId(null)
    setSheetOpen(false)
    inputRef.current?.focus()
  }

  const sidebar = (
    <>
      <div className="flex min-h-0 flex-1 flex-col">
        <ConversationList
          conversations={conversations}
          activeId={activeId}
          saveFailed={saveFailed}
          onSelect={(id) => {
            setActiveId(id)
            setSheetOpen(false)
          }}
          onDelete={deleteConversation}
        />
      </div>
      <div className="border-t border-sidebar-border px-4 pt-3">
        {/* Stays here after the banner is closed, until the app is opened from the home screen. */}
        {install.method && (
          <Button
            variant="ghost"
            className="w-full justify-start text-muted-foreground hover:text-foreground"
            onClick={showInstall}
          >
            <SmartphoneIcon />
            Pasang aplikasi
          </Button>
        )}
        <Button asChild variant="ghost" className="w-full justify-start text-muted-foreground hover:text-foreground">
          <Link href="/personalization">
            <UserRoundPenIcon />
            Personalisasi
          </Link>
        </Button>
        <Button asChild variant="ghost" className="w-full justify-start text-muted-foreground hover:text-foreground">
          <Link href="/providers">
            <ServerCogIcon />
            Penyedia AI
          </Link>
        </Button>
      </div>
      <ThemePicker />
    </>
  )

  // Rendered inside the scroller, so its scrollbar runs the full height of the column.
  const dock = (
    <>
      <div className="mx-auto w-full max-w-2xl px-3 sm:px-4 lg:max-w-3xl">
        {!conversation && !receipt.scan && <InstallBanner install={install} onShowSteps={showInstall} />}
        {receipt.scan && (
          <ReceiptCard scan={receipt.scan} onRetry={() => receipt.retry(receiptModel)} onClose={receipt.close} />
        )}
        <Composer
          inputRef={inputRef}
          busy={phase !== undefined}
          models={models}
          model={model}
          onModelChange={selectModel}
          thinking={thinking}
          onThinkingChange={setThinking}
          onSend={send}
          onStop={() => conversation && stopReply(conversation.id)}
          onScanReceipt={(file) => void receipt.start(file, receiptModel)}
        />
      </div>
      {/* The Rare UI licence requires this credit to stay visible. */}
      <footer className="flex flex-wrap justify-center gap-x-4 px-4 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-[11px] text-muted-foreground sm:pt-2 sm:pb-3 sm:text-xs">
        {usage && (
          <>
            <span className="tabular-nums max-sm:hidden">Total percakapan: {formatUsage(usage)}</span>
            <span className="tabular-nums sm:hidden">Total {formatUsageShort(usage)}</span>
          </>
        )}
        <span>AI bisa keliru. Periksa info penting.</span>
        <a
          href="https://rareui.com"
          target="_blank"
          rel="noopener"
          // The padding gives a fingertip room without moving the line.
          className="-my-2 py-2 underline underline-offset-3 hover:text-foreground"
        >
          Orb by Rare UI
        </a>
      </footer>
    </>
  )

  // The insets are zero in a browser tab and make room for the notch and the home indicator on the home screen.
  return (
    <div className="flex h-dvh overflow-hidden pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
      <aside aria-label="Percakapan" className="hidden w-72 shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">
        <div className="p-4">
          <Button size="lg" variant="outline" className="w-full bg-card" onClick={startNewChat}>
            <PlusIcon />
            Obrolan baru
          </Button>
        </div>
        {sidebar}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-2 border-b px-2 py-2 md:hidden">
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon-lg" aria-label="Buka daftar percakapan">
                <MenuIcon />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="gap-0 bg-sidebar pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
            >
              <SheetHeader>
                <SheetTitle>Percakapan</SheetTitle>
                <SheetDescription className="sr-only">Pilih atau hapus percakapan yang tersimpan</SheetDescription>
              </SheetHeader>
              {sidebar}
            </SheetContent>
          </Sheet>
          <p className="min-w-0 truncate text-sm font-medium">{conversation?.title ?? "Asisten AI"}</p>
          <Button variant="ghost" size="icon-lg" aria-label="Obrolan baru" onClick={startNewChat}>
            <PlusIcon />
          </Button>
        </header>

        <main className="flex min-h-0 flex-1 flex-col">
          {conversation ? (
            <MessageList key={conversation.id} messages={conversation.messages} phase={phase} onRetry={retry}>
              {dock}
            </MessageList>
          ) : (
            <EmptyState onSend={send}>{dock}</EmptyState>
          )}
        </main>

        <InstallSteps install={install} open={installStepsOpen} onOpenChange={setInstallStepsOpen} />
      </div>
    </div>
  )
}

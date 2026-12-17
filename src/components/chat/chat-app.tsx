"use client"

import { ChevronDownIcon, PlusIcon, ServerCogIcon, Settings2Icon, SmartphoneIcon, UserRoundPenIcon } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import Link from "next/link"
import { type CSSProperties, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { Sidebar, SidebarContent, SidebarInset, SidebarProvider, SidebarTrigger, useSidebar } from "@/components/ui/sidebar"
import { toast } from "@/components/ui/toaster"
import { conversationUsage, deleteConversation, retryReply, sendMessage, stopReply, useChatStore } from "@/lib/chat-store"
import { useLanguage } from "@/lib/i18n-client"
import type { PreparedImage } from "@/lib/image"
import { useInstall } from "@/lib/install"
import { cn } from "@/lib/utils"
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
import { LanguagePicker } from "./language-picker"
import { DOCK_CLASS, MessageList } from "./message-list"
import { ReceiptCard } from "./receipt-card"
import { ThemePicker } from "./theme-picker"
import { useReceiptScan } from "./use-receipt-scan"

// Everyday tasks anyone might bring, none of which needs a search key on the server.
// The prompts are dictionary keys, so the suggestions follow the app's language.
const SUGGESTIONS = [
  { label: "chat.suggestion.write.label", prompt: "chat.suggestion.write.prompt" },
  { label: "chat.suggestion.explain.label", prompt: "chat.suggestion.explain.prompt" },
  { label: "chat.suggestion.plan.label", prompt: "chat.suggestion.plan.prompt" },
  { label: "chat.suggestion.calculate.label", prompt: "chat.suggestion.calculate.prompt" },
] as const

function EmptyState({ onSend, children }: { onSend: (content: string) => void; children: ReactNode }) {
  const { t } = useLanguage()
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
          {t("chat.empty.title")}
        </h1>
        <p className="mt-2 max-w-sm text-pretty text-muted-foreground [@media(max-height:30rem)]:hidden">
          {t("chat.empty.subtitle")}
        </p>
        {/* Two cards on phones, so the heading and the message box stay in view. */}
        <div className="mt-6 grid w-full max-w-xl gap-2 sm:grid-cols-2 [@media(max-height:30rem)]:mt-4">
          {SUGGESTIONS.map(({ label, prompt }) => (
            <button
              key={label}
              type="button"
              onClick={() => onSend(t(prompt))}
              className="flex flex-col gap-1 rounded-xl border border-border bg-card px-3.5 py-3 text-left transition-colors outline-none hover:border-primary/40 hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:nth-[n+3]:hidden"
            >
              <span className="font-mono text-[11px] font-medium tracking-wider text-primary uppercase">{t(label)}</span>
              <span className="text-sm text-pretty text-muted-foreground">{t(prompt)}</span>
            </button>
          ))}
        </div>
      </div>
      <div className={DOCK_CLASS}>{children}</div>
    </div>
  )
}

// The provider lives here so ChatShell can toggle the mobile sidebar from anywhere.
export function ChatApp() {
  // Desktop sidebar width in px; a fresh visitor gets the 16rem default.
  const [width, setWidth] = useState(256)
  useEffect(() => {
    const saved = Number(localStorage.getItem("sidebar-width"))
    if (saved >= 220 && saved <= 480) setWidth(saved)
  }, [])
  const resizeWidth = useCallback((value: number) => {
    setWidth(value)
    localStorage.setItem("sidebar-width", String(value))
  }, [])

  return (
    <SidebarProvider
      className="h-dvh overflow-hidden pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]"
      style={{ "--sidebar-width": `${width}px` } as CSSProperties}
    >
      <ChatShell onResize={resizeWidth} />
    </SidebarProvider>
  )
}

function ChatShell({ onResize }: { onResize: (width: number) => void }) {
  const { conversations, phases, saveFailed } = useChatStore()
  const { models, selected: model, target, preferredModel, select: selectModel } = useModels()
  const { lang, t } = useLanguage()
  useSystemThemeSync()
  const [activeId, setActiveId] = useState<string | null>(null)
  const [thinking, setThinking] = useThinking(model?.id ?? preferredModel)
  const { settings: personalizationSettings } = usePersonalization()
  const personalization = useMemo(() => requestPersonalization(personalizationSettings), [personalizationSettings])
  const receipt = useReceiptScan()
  const { setOpenMobile } = useSidebar()
  const install = useInstall()
  const [installStepsOpen, setInstallStepsOpen] = useState(false)
  // Settings default open, so what exists stays visible; it just gains one header row.
  const [settingsOpen, setSettingsOpen] = useState(true)
  const reduced = useReducedMotion() ?? false
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // Undefined for a new chat, and when the open conversation was deleted in another tab.
  const conversation = conversations.find((item) => item.id === activeId)
  const phase = conversation && phases[conversation.id]
  const usage = conversation && conversationUsage(conversation)

  // Until the models have loaded, the server decides and reports what is not possible.
  const vision = model?.supportsVision ?? true
  const send = (content: string, images: PreparedImage[] = []) =>
    setActiveId(sendMessage(activeId, content, images, { thinking, ...target, preferredModel, vision, personalization }))
  const retry = useCallback(() => {
    if (activeId) retryReply(activeId, { thinking, ...target, preferredModel, vision, personalization })
  }, [activeId, thinking, target, preferredModel, vision, personalization])
  // Receipts are read by Aria Router only. With a model of the user's own, its default does it.
  const receiptModel = target.provider ? undefined : model?.id

  function showInstall() {
    setOpenMobile(false)
    if (install.method === "steps") setInstallStepsOpen(true)
    else void install.prompt()
  }

  function startNewChat() {
    setActiveId(null)
    setOpenMobile(false)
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
            setOpenMobile(false)
          }}
          onDelete={(id) => {
            deleteConversation(id)
            toast.success(t("conversations.deleted"))
          }}
        />
      </div>
      {/* One collapsible group holds every setting: install, personalization, providers, language, theme. */}
      <div className="border-t border-sidebar-border">
        <button
          type="button"
          aria-expanded={settingsOpen}
          onClick={() => setSettingsOpen((open) => !open)}
          className="flex w-full items-center gap-2.5 px-4 py-3 text-sm font-medium outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Settings2Icon className="size-4 shrink-0" />
          {t("settings.title")}
          <ChevronDownIcon
            className={cn("ml-auto size-4 text-muted-foreground transition-transform", !settingsOpen && "-rotate-90")}
          />
        </button>
        {/* AnimatePresence keeps the section mounted while the close animation runs. */}
        <AnimatePresence initial={false}>
          {settingsOpen ? (
          <motion.div
            initial={reduced ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduced ? undefined : { height: 0, opacity: 0 }}
            transition={{ type: "spring", duration: 0.35, bounce: 0.1 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-2">
            {/* Stays here after the banner is closed, until the app is opened from the home screen. */}
            {install.method && (
              <Button
                variant="ghost"
                className="w-full justify-start text-muted-foreground hover:text-foreground"
                onClick={showInstall}
              >
                <SmartphoneIcon />
                {t("chat.sidebar.install")}
              </Button>
            )}
            <Button asChild variant="ghost" className="w-full justify-start text-muted-foreground hover:text-foreground">
              <Link href="/personalization">
                <UserRoundPenIcon />
                {t("chat.sidebar.personalization")}
              </Link>
            </Button>
            <Button asChild variant="ghost" className="w-full justify-start text-muted-foreground hover:text-foreground">
              <Link href="/providers">
                <ServerCogIcon />
                {t("chat.sidebar.providers")}
              </Link>
            </Button>
            <LanguagePicker />
            <ThemePicker />
            </div>
          </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
      {/* The Rare UI licence requires this credit to stay visible. */}
      <a
        href="https://rareui.com"
        target="_blank"
        rel="noopener"
        className="block px-4 py-3 text-[11px] text-muted-foreground underline underline-offset-3 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        Orb by Rare UI
      </a>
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
      <footer className="flex flex-wrap justify-center gap-x-4 px-4 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-[11px] text-muted-foreground sm:pt-2 sm:pb-3 sm:text-xs">
        {usage && (
          <>
            <span className="tabular-nums max-sm:hidden">{t("chat.footer.total", { usage: formatUsage(usage, lang) })}</span>
            <span className="tabular-nums sm:hidden">{t("chat.footer.totalShort", { usage: formatUsageShort(usage, lang) })}</span>
          </>
        )}
        <span>{t("chat.footer.disclaimer")}</span>
      </footer>
    </>
  )

  // The insets are zero in a browser tab and make room for the notch and the home indicator on the home screen.
  return (
    <>
      <Sidebar side="left" onResize={onResize}>
        <div className="flex h-full flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">
          <div className="p-4">
            <Button size="lg" variant="outline" className="w-full bg-card" onClick={startNewChat}>
              <PlusIcon />
              {t("chat.sidebar.new")}
            </Button>
          </div>
          {sidebar}
        </div>
      </Sidebar>

      <SidebarInset>
        <header className="flex items-center gap-1 border-b px-2 py-2">
          <SidebarTrigger aria-label={t("chat.sidebar.toggle")} className="shrink-0" />
          <p className="min-w-0 flex-1 truncate text-sm font-medium">{conversation?.title ?? t("app.name")}</p>
          <Button
            variant="ghost"
            size="icon-lg"
            className="shrink-0 md:hidden"
            aria-label={t("chat.sidebar.new")}
            onClick={startNewChat}
          >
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
      </SidebarInset>
    </>
  )
}

"use client"

import { ArrowDownIcon, RotateCcwIcon } from "lucide-react"
import { memo, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { StreamingResponse } from "@/components/ui/streaming-response"
import type { ChatErrorCode } from "@/lib/chat-protocol"
import { errorMessage } from "@/lib/i18n"
import { useLanguage } from "@/lib/i18n-client"
import type { AgentPhase, AssistantMessage, AssistantPart, Message, ToolPart } from "@/lib/chat-store"
import { formatUsage } from "@/lib/usage"

import { AgentOrb } from "./agent-orb"
import { useCitations } from "./citations"
import { MessageImages } from "./message-images"
import { isPageRead, PageReads } from "./page-reads"
import { ProcessGroup } from "./process-group"
import { ReasoningBlock } from "./reasoning-block"
import { ToolActivity } from "./tool-activity"
import { WorkingStatus } from "./working-status"

// The same request would fail again. After a quota or model error, another model may work.
const PERMANENT_ERRORS: ChatErrorCode[] = ["bad_request", "config", "too_large", "unauthorized"]

function noteFor(message: AssistantMessage, t: ReturnType<typeof useLanguage>["t"]): string | null {
  switch (message.finish) {
    case "stop":
      return message.parts.some((part) => part.type !== "reasoning") ? null : t("messages.note.none")
    case "length":
      return t("messages.note.length")
    case "max_steps":
      return t("messages.note.maxSteps")
    default:
      return t("messages.note.stopped")
  }
}

/** Pages read one after another share a single list of sources. */
function groupPageReads(parts: AssistantPart[], active: boolean): (AssistantPart | ToolPart[])[] {
  const groups: (AssistantPart | ToolPart[])[] = []
  for (const part of parts) {
    const last = groups.at(-1)
    if (!isPageRead(part, active)) groups.push(part)
    else if (Array.isArray(last)) last.push(part)
    else groups.push([part])
  }
  return groups
}

type Group = AssistantPart | ToolPart[]

/** Steps in a row, between answer texts, go under one header when there are two or more. */
function splitSteps(groups: Group[]): ({ steps: Group[]; start: number } | { text: Group; start: number })[] {
  const segments: ({ steps: Group[]; start: number } | { text: Group; start: number })[] = []
  groups.forEach((group, index) => {
    const last = segments.at(-1)
    if (!Array.isArray(group) && group.type === "text") segments.push({ text: group, start: index })
    else if (last && "steps" in last) last.steps.push(group)
    else segments.push({ steps: [group], start: index })
  })
  return segments
}

type AssistantRowProps = {
  message: AssistantMessage
  isLast: boolean
  phase?: AgentPhase
  onRetry: () => void
}

function AssistantRow({ message, isLast, phase, onRetry }: AssistantRowProps) {
  const { lang, t } = useLanguage()
  const active = phase !== undefined
  const groups = groupPageReads(message.parts, active)
  const note = active || message.error ? null : noteFor(message, t)
  const canRetry =
    isLast && !active && (message.error ? !PERMANENT_ERRORS.includes(message.error.code) : message.finish !== "stop" || note)
  const renderLink = useCitations(message)

  const renderGroup = (part: Group, index: number) => {
    if (Array.isArray(part)) return <PageReads key={index} parts={part} />
    if (part.type === "tool") return <ToolActivity key={index} part={part} active={active} />
    const isLastPart = index === groups.length - 1
    if (part.type === "reasoning") {
      return <ReasoningBlock key={index} text={part.text} active={active && isLastPart} />
    }
    return (
      <StreamingResponse
        key={index}
        text={part.text}
        status={active && isLastPart ? "streaming" : message.finish === "stopped" ? "stopped" : "done"}
        // Words per second. The default of 8 falls behind a real model.
        speed={30}
        ink="var(--signal)"
        actions={!active && isLastPart}
        onRetry={isLast && !canRetry && !message.error ? onRetry : undefined}
        renderLink={renderLink}
        className="my-3 text-base/7 first:mt-0 last:mb-0"
      />
    )
  }

  return (
    <div className="flex gap-3">
      <AgentOrb size={28} live={isLast} phase={phase} />
      <div className="min-w-0 flex-1 pt-0.5">
        {splitSteps(groups).map((segment) => {
          if ("text" in segment) return renderGroup(segment.text, segment.start)
          const { steps, start } = segment
          if (steps.length === 1) return renderGroup(steps[0], start)
          const running = active && start + steps.length === groups.length
          return (
            // Keyed by where the run starts, so it keeps its open state while steps are added.
            <ProcessGroup key={`g${start}`} steps={steps} running={running}>
              {steps.map((step, offset) => renderGroup(step, start + offset))}
            </ProcessGroup>
          )
        })}
        {phase && <WorkingStatus phase={phase} lastPart={message.parts.at(-1)} />}
        {message.error && (
          <p role="alert" className="mt-2 text-destructive first:mt-0">
            {errorMessage(message.error, lang)}
          </p>
        )}
        {note && <p className="mt-2 text-sm text-muted-foreground first:mt-0">{note}</p>}
        {canRetry && (
          <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>
            <RotateCcwIcon />
            {t("common.retry")}
          </Button>
        )}
        {message.usage && !active && (
          <p className="mt-3 text-xs text-muted-foreground tabular-nums">
            {message.model && `${message.model}: `}
            {formatUsage(message.usage, lang)}
          </p>
        )}
      </div>
    </div>
  )
}

const MessageRow = memo(function MessageRow({
  message,
  ...props
}: Omit<AssistantRowProps, "message"> & { message: Message }) {
  if (message.role === "assistant") return <AssistantRow message={message} {...props} />
  return (
    <div className="ml-auto flex max-w-[85%] flex-col items-end gap-2">
      {message.images && <MessageImages images={message.images} />}
      {message.content && (
        <div className="max-w-full rounded-2xl rounded-br-sm bg-secondary px-4 py-2.5 leading-7 wrap-anywhere whitespace-pre-wrap">
          {message.content}
        </div>
      )}
    </div>
  )
})

/**
 * Holds the message box and footer at the bottom of a scroller. Being inside the scroller
 * lets its scrollbar run the full height instead of stopping above the message box.
 */
export const DOCK_CLASS =
  "sticky bottom-0 z-10 mt-auto bg-background before:pointer-events-none before:absolute before:inset-x-0 before:-top-6 before:h-6 before:bg-linear-to-t before:from-background"

type MessageListProps = {
  messages: Message[]
  phase?: AgentPhase
  onRetry: () => void
  /** The message box and footer, kept at the bottom. */
  children: ReactNode
}

export function MessageList({ messages, phase, onRetry, children }: MessageListProps) {
  const { t } = useLanguage()
  const scroller = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const dock = useRef<HTMLDivElement>(null)
  // Follow new text until the reader scrolls up, and again once they return to the end.
  const following = useRef(true)
  const lastTop = useRef(0)
  // Far enough from the end that the newest text is out of sight, which shows the way back down.
  const [away, setAway] = useState(false)
  const measureAway = (element: HTMLElement) =>
    setAway(element.scrollHeight - element.scrollTop - element.clientHeight > element.clientHeight / 2)

  const lastUserId = messages.findLast((message) => message.role === "user")?.id
  useLayoutEffect(() => {
    following.current = true
  }, [lastUserId])

  // StreamingResponse reveals text at its own pace, so follow the height, not the data.
  useEffect(() => {
    const element = scroller.current
    if (!element || !content.current) return
    const observer = new ResizeObserver(() => {
      if (following.current) element.scrollTop = element.scrollHeight
      // A reply that grows below the reader moves the end away without a scroll.
      else measureAway(element)
    })
    observer.observe(content.current)
    // The window resizes, and the message box grows with its text.
    observer.observe(element)
    if (dock.current) observer.observe(dock.current)
    return () => observer.disconnect()
  }, [])

  function handleScroll() {
    const element = scroller.current
    if (!element) return
    const atEnd = element.scrollHeight - element.scrollTop - element.clientHeight < 48
    // Being away from the end is not enough: the text may have grown since the last scroll.
    if (atEnd) following.current = true
    else if (element.scrollTop < lastTop.current) following.current = false
    lastTop.current = element.scrollTop
    measureAway(element)
  }

  function scrollToEnd() {
    const element = scroller.current
    if (!element) return
    following.current = true
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    element.scrollTo({ top: element.scrollHeight, behavior: smooth ? "smooth" : "auto" })
  }

  return (
    <div
      ref={scroller}
      onScroll={handleScroll}
      className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain [scrollbar-gutter:stable_both-edges]"
    >
      <div ref={content} className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-6 sm:py-8 lg:max-w-3xl">
        {messages.map((message, index) => {
          const isLast = index === messages.length - 1
          return (
            <MessageRow
              key={message.id}
              message={message}
              isLast={isLast}
              phase={isLast ? phase : undefined}
              onRetry={onRetry}
            />
          )
        })}
      </div>
      <div ref={dock} className={DOCK_CLASS}>
        {away && (
          <Button
            variant="outline"
            size="icon"
            aria-label={t("messages.newest")}
            onClick={scrollToEnd}
            className="absolute -top-12 left-1/2 z-10 -translate-x-1/2 rounded-full bg-card shadow-md animate-in fade-in-0 zoom-in-90 dark:bg-card dark:hover:bg-accent"
          >
            <ArrowDownIcon />
          </Button>
        )}
        {children}
      </div>
    </div>
  )
}

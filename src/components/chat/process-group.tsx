"use client"

import { ChevronDownIcon, ListTreeIcon } from "lucide-react"
import { useState, type ReactNode } from "react"

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import type { AssistantPart, ToolPart } from "@/lib/chat-store"
import { useLanguage } from "@/lib/i18n-client"

/** What a run of steps did, for example "Thinking, 2 web searches, 3 pages". */
export function describeSteps(steps: (AssistantPart | ToolPart[])[], t: ReturnType<typeof useLanguage>["t"]): { label: string; failed: number } {
  const parts = steps.flat()
  const tools = parts.filter((part): part is ToolPart => part.type === "tool")
  const count = (name: string) => tools.filter((tool) => tool.name === name).length
  const searches = count("web_search")
  const pages = count("fetch_url")
  const others = tools.length - searches - pages
  const pieces = [
    parts.some((part) => part.type === "reasoning") && t("process.thinking"),
    searches > 0 && t("process.searches", { n: searches }),
    pages > 0 && t("process.pages", { n: pages }),
    others > 0 && t("process.others", { n: others }),
  ].filter(Boolean) as string[]
  const label = pieces.join(", ")
  return {
    label: label.charAt(0).toUpperCase() + label.slice(1),
    failed: tools.filter((tool) => tool.result && !tool.result.ok).length,
  }
}

type ProcessGroupProps = {
  steps: (AssistantPart | ToolPart[])[]
  /** The agent is still working on these steps. */
  running: boolean
  children: ReactNode
}

/**
 * Thinking and tool steps in a row, under one header. Open while the agent works on them and
 * closed once it moves on, unless the user opened or closed it. Each step keeps its own toggle.
 */
export function ProcessGroup({ steps, running, children }: ProcessGroupProps) {
  const [choice, setChoice] = useState<boolean | null>(null)
  const { t } = useLanguage()
  const { label, failed } = describeSteps(steps, t)

  return (
    <Collapsible
      open={choice ?? running}
      onOpenChange={setChoice}
      className="my-3 max-w-full rounded-lg border bg-card/50 text-sm first:mt-0"
    >
      <CollapsibleTrigger className="group flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        <ListTreeIcon className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {failed > 0 && <span className="shrink-0 text-xs text-destructive">{t("process.failed", { n: failed })}</span>}
        <span className="shrink-0 text-xs text-muted-foreground">
          {running ? t("common.running") : t("process.steps", { n: steps.flat().length })}
        </span>
        <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="border-t px-2 py-2 [&>*]:my-2 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  )
}

"use client"

import {
  CalculatorIcon,
  ChevronDownIcon,
  ClockIcon,
  GlobeIcon,
  SearchIcon,
  WrenchIcon,
  type LucideIcon,
} from "lucide-react"

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import type { ToolPart } from "@/lib/chat-store"
import { useLanguage } from "@/lib/i18n-client"
import { cn } from "@/lib/utils"

const ICONS: Record<string, LucideIcon> = {
  get_current_time: ClockIcon,
  calculate: CalculatorIcon,
  fetch_url: GlobeIcon,
  web_search: SearchIcon,
}

function formatArguments(raw: string): string {
  try {
    return JSON.stringify(JSON.parse(raw || "{}"), null, 2)
  } catch {
    return raw
  }
}

export function ToolActivity({ part, active }: { part: ToolPart; active: boolean }) {
  const { t } = useLanguage()
  const Icon = ICONS[part.name] ?? WrenchIcon
  const failed = part.result ? !part.result.ok : !active
  const status = part.result
    ? part.result.ok
      ? t("common.done")
      : t("common.failed")
    : active
      ? t("common.running")
      : t("common.unfinished")

  return (
    <Collapsible className="my-3 max-w-full rounded-lg border bg-card text-sm first:mt-0">
      <CollapsibleTrigger className="group flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        <Icon className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate font-mono text-[0.8125rem]">{part.name}</span>
        <span className={cn("ml-auto shrink-0 text-xs", failed ? "text-destructive" : "text-muted-foreground")}>
          {status}
        </span>
        <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <dl className="space-y-3 border-t px-3 py-3 text-xs">
          <div>
            <dt className="mb-1 text-muted-foreground">{t("tool.arguments")}</dt>
            <dd className="font-mono wrap-anywhere whitespace-pre-wrap">{formatArguments(part.arguments)}</dd>
          </div>
          {part.result && (
            <div>
              <dt className="mb-1 text-muted-foreground">{t("tool.result")}</dt>
              <dd className="leading-5 wrap-anywhere whitespace-pre-wrap">{part.result.summary}</dd>
            </div>
          )}
        </dl>
      </CollapsibleContent>
    </Collapsible>
  )
}

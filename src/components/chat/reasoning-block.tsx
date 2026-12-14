"use client"

import { ChevronDownIcon, LightbulbIcon } from "lucide-react"

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { useLanguage } from "@/lib/i18n-client"

/** What the model thought before answering. Closed by default, also while it is thinking. */
export function ReasoningBlock({ text, active }: { text: string; active: boolean }) {
  const { t } = useLanguage()
  return (
    <Collapsible className="my-3 max-w-full rounded-lg border bg-card text-sm first:mt-0">
      <CollapsibleTrigger className="group flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        <LightbulbIcon className="size-4 shrink-0 text-muted-foreground" />
        <span className="flex-1 truncate">{t("reasoning.title")}</span>
        {active && <span className="shrink-0 text-xs text-muted-foreground">{t("common.running")}</span>}
        <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="max-h-80 overflow-y-auto border-t px-3 py-3 leading-6 wrap-anywhere whitespace-pre-wrap text-muted-foreground">
          {text.trim()}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

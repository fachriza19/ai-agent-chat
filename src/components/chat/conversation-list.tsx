"use client"

import { SearchIcon, XIcon } from "lucide-react"
import { useState } from "react"

import { DeleteButton } from "@/components/ui/delete-button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import type { Conversation } from "@/lib/chat-store"
import { useLanguage } from "@/lib/i18n-client"
import { cn } from "@/lib/utils"

type ConversationListProps = {
  conversations: Conversation[]
  activeId: string | null
  saveFailed: boolean
  onSelect: (id: string) => void
  onDelete: (id: string) => void
}

/** Case and accents are ignored, and every word must appear, in any order. */
function matches(title: string, query: string) {
  const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
  const haystack = fold(title)
  return fold(query).split(/\s+/).filter(Boolean).every((word) => haystack.includes(word))
}

export function ConversationList({ conversations, activeId, saveFailed, onSelect, onDelete }: ConversationListProps) {
  const { t } = useLanguage()
  const [query, setQuery] = useState("")
  const shown = query.trim() ? conversations.filter((item) => matches(item.title, query)) : conversations

  return (
    <>
      {saveFailed && (
        <p role="alert" className="px-4 pb-3 text-sm text-destructive">
          {t("conversations.saveFailed")}
        </p>
      )}
      {conversations.length === 0 ? (
        <p className="px-4 text-sm text-muted-foreground">
          {t("conversations.empty")}
        </p>
      ) : (
        <>
          <div role="search" className="px-2 pb-2">
            {/* The wrapper matches the input's box, so top-1/2 centers on the field, not its padding. */}
            <div className="relative">
              <SearchIcon aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") setQuery("")
                }}
                placeholder={t("conversations.search")}
                aria-label={t("conversations.search")}
                // Below 16px, iOS zooms the page when the field gets focus.
                className="h-9 pr-8 pl-8 max-md:text-base [&::-webkit-search-cancel-button]:hidden"
              />
              {query && (
                <button
                  type="button"
                  aria-label={t("conversations.clearSearch")}
                  onClick={() => setQuery("")}
                  className="absolute top-1/2 right-1.5 grid size-6 -translate-y-1/2 place-items-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <XIcon className="size-4" />
                </button>
              )}
            </div>
          </div>
          {shown.length === 0 && (
            <p role="status" className="px-4 text-sm text-muted-foreground">
              {t("conversations.noMatch")}
            </p>
          )}
          {/* Radix wraps the content in a display:table div, which would defeat truncation. */}
          <ScrollArea className="min-h-0 flex-1 [&_[data-slot=scroll-area-viewport]>div]:block!">
            <ul className="space-y-0.5 px-2 pb-4">
              {shown.map(({ id, title }) => (
                <li
                  key={id}
                  className={cn(
                    "group flex items-center gap-1 rounded-lg pr-1 hover:bg-sidebar-accent/60",
                    id === activeId && "bg-primary/12 text-primary hover:bg-primary/12"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSelect(id)}
                    aria-current={id === activeId ? "true" : undefined}
                    className="min-w-0 flex-1 truncate rounded-lg px-2.5 py-2.5 text-left pointer-coarse:py-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {title}
                  </button>
                  {/* DeleteButton is 48px tall by design; zoom fits it to the row. */}
                  <DeleteButton
                    label={t("conversations.deleteOne", { title })}
                    onConfirm={() => onDelete(id)}
                    className="shrink-0 bg-transparent [zoom:0.85] focus-within:opacity-100! data-[state=open]:opacity-100! pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100"
                  />
                </li>
              ))}
            </ul>
          </ScrollArea>
        </>
      )}
    </>
  )
}

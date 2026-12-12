"use client"

import { DeleteButton } from "@/components/ui/delete-button"
import { ScrollArea } from "@/components/ui/scroll-area"
import type { Conversation } from "@/lib/chat-store"
import { cn } from "@/lib/utils"

type ConversationListProps = {
  conversations: Conversation[]
  activeId: string | null
  saveFailed: boolean
  onSelect: (id: string) => void
  onDelete: (id: string) => void
}

export function ConversationList({ conversations, activeId, saveFailed, onSelect, onDelete }: ConversationListProps) {
  return (
    <>
      {saveFailed && (
        <p role="alert" className="px-4 pb-3 text-sm text-destructive">
          Penyimpanan browser penuh, jadi perubahan terbaru tidak tersimpan. Hapus beberapa percakapan.
        </p>
      )}
      {conversations.length === 0 ? (
        <p className="px-4 text-sm text-muted-foreground">
          Percakapan akan tersimpan di browser ini.
        </p>
      ) : (
        // Radix wraps the content in a display:table div, which would defeat truncation.
        <ScrollArea className="min-h-0 flex-1 [&_[data-slot=scroll-area-viewport]>div]:block!">
          <ul className="space-y-0.5 px-2 pb-4">
            {conversations.map(({ id, title }) => (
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
                  label={`Hapus percakapan: ${title}`}
                  onConfirm={() => onDelete(id)}
                  className="shrink-0 bg-transparent [zoom:0.85] focus-within:opacity-100! data-[state=open]:opacity-100! pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100"
                />
              </li>
            ))}
          </ul>
        </ScrollArea>
      )}
    </>
  )
}

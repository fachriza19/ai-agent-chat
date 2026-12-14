"use client"

import { ImagePlusIcon, PlusIcon, ReceiptTextIcon } from "lucide-react"
import { DropdownMenu } from "radix-ui"

import { Button } from "@/components/ui/button"
import { useLanguage } from "@/lib/i18n-client"

type AttachMenuProps = {
  /** False when the selected model cannot see images, which both choices need. */
  canSee: boolean
  onAddImage: () => void
  onScanReceipt: () => void
  className?: string
}

const ITEM =
  "flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-[15px] outline-none select-none data-disabled:pointer-events-none data-disabled:opacity-50 data-highlighted:bg-accent [&_svg]:size-5 [&_svg]:text-muted-foreground"

/**
 * On a phone the two attach buttons share one, so the model name in the row keeps its room.
 * Above the small breakpoint the composer shows them side by side instead.
 */
export function AttachMenu({ canSee, onAddImage, onScanReceipt, className }: AttachMenuProps) {
  const { t } = useLanguage()
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button variant="ghost" size="icon" aria-label={t("attach.attach")} className={className}>
          <PlusIcon className="size-5" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          side="top"
          align="start"
          sideOffset={8}
          collisionPadding={8}
          className="z-50 min-w-52 rounded-2xl border bg-popover p-1.5 text-popover-foreground shadow-[0_12px_40px_-12px_rgba(0,0,0,0.25)] data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 dark:shadow-[0_12px_40px_-12px_rgba(0,0,0,0.7)]"
        >
          <DropdownMenu.Item disabled={!canSee} onSelect={onAddImage} className={ITEM}>
            <ImagePlusIcon aria-hidden />
            {t("attach.addImage")}
          </DropdownMenu.Item>
          <DropdownMenu.Item disabled={!canSee} onSelect={onScanReceipt} className={ITEM}>
            <ReceiptTextIcon aria-hidden />
            {t("attach.scan")}
          </DropdownMenu.Item>
          {!canSee && (
            <p className="px-3 pt-1.5 pb-1 text-xs text-muted-foreground">{t("attach.noVision")}</p>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

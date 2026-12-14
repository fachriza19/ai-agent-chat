"use client"

import { CheckCircle2Icon, InfoIcon, TriangleAlertIcon, XCircleIcon, XIcon } from "lucide-react"
import { useSyncExternalStore } from "react"
import { Toast as ToastPrimitive } from "radix-ui"

import { useLanguage } from "@/lib/i18n-client"
import { cn } from "@/lib/utils"

export type ToastKind = "success" | "error" | "warning" | "info"

type ToastItem = { id: number; kind: ToastKind; message: string }

// Module store, so event handlers anywhere can fire a toast without wiring context.
let items: ToastItem[] = []
let nextId = 0
const listeners = new Set<() => void>()

function emit() {
  for (const listen of listeners) listen()
}

/** Fire a toast. Returns the id, so rare long flows can dismiss it themselves. */
export function toast(kind: ToastKind, message: string): number {
  const id = ++nextId
  items = [...items, { id, kind, message }]
  emit()
  return id
}

function dismissToast(id: number) {
  items = items.filter((item) => item.id !== id)
  emit()
}

function useToasts(): ToastItem[] {
  return useSyncExternalStore(
    (listen) => (listeners.add(listen), () => listeners.delete(listen)),
    () => items,
    () => items,
  )
}

const KIND: Record<ToastKind, { icon: typeof InfoIcon; className: string }> = {
  success: { icon: CheckCircle2Icon, className: "text-primary" },
  error: { icon: XCircleIcon, className: "text-destructive" },
  warning: { icon: TriangleAlertIcon, className: "text-amber-600 dark:text-amber-400" },
  info: { icon: InfoIcon, className: "text-foreground" },
}

/** Mounted once in the layout; renders the toast stack and listens to the store. */
export function Toaster() {
  const { t } = useLanguage()
  const toasts = useToasts()
  return (
    <ToastPrimitive.Provider swipeDirection="up" duration={5000}>
      {toasts.map(({ id, kind, message }) => {
        const { icon: Icon, className } = KIND[kind]
        return (
          <ToastPrimitive.Root
            key={id}
            onOpenChange={(open) => {
              if (!open) dismissToast(id)
            }}
            className="flex items-start gap-3 rounded-xl border bg-popover py-3 pr-2 pl-3.5 text-popover-foreground shadow-lg outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-top-full data-[swipe=move]:translate-y-[var(--radix-toast-swipe-move-y)] data-[swipe=cancel]:translate-y-0 data-[swipe=end]:animate-out data-[swipe=end]:fade-out-0 data-[swipe=end]:slide-out-to-top-full"
          >
            <Icon className={cn("mt-0.5 size-5 shrink-0", className)} aria-hidden />
            <ToastPrimitive.Description className="min-w-0 flex-1 self-center text-sm text-pretty">
              {message}
            </ToastPrimitive.Description>
            <ToastPrimitive.Close
              aria-label={t("toast.dismiss")}
              className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <XIcon className="size-4" />
            </ToastPrimitive.Close>
          </ToastPrimitive.Root>
        )
      })}
      {/* Top center, under the home-screen status bar strip. */}
      <ToastPrimitive.Viewport className="fixed inset-x-0 top-0 z-60 flex flex-col items-center gap-2 px-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] outline-none" />
    </ToastPrimitive.Provider>
  )
}

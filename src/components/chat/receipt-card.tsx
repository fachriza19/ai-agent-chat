"use client"

import { PlusIcon, RotateCcwIcon, XIcon } from "lucide-react"
import { useState, type ComponentProps } from "react"

import { AiStatus } from "@/components/ui/ai-status"
import { Button } from "@/components/ui/button"
import type { Receipt, ReceiptResponse } from "@/lib/chat-protocol"
import { errorMessage } from "@/lib/i18n"
import { useLanguage } from "@/lib/i18n-client"
import { formatUsage } from "@/lib/usage"
import { cn } from "@/lib/utils"

import type { ReceiptScan } from "./use-receipt-scan"

function Field({ label, className, ...props }: ComponentProps<"input"> & { label: string }) {
  return (
    <label className={cn("block min-w-0 text-xs text-muted-foreground", className)}>
      {label}
      <input
        {...props}
        // Below 16px, iOS zooms the page when the field gets focus.
        className="mt-1 block h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 max-md:text-base"
      />
    </label>
  )
}

function NumberField({ value, onChange, ...props }: { label: string; className?: string; value: number; onChange: (value: number) => void }) {
  return (
    <Field
      {...props}
      type="number"
      step="any"
      inputMode="decimal"
      // An emptied field is NaN until something is typed.
      value={Number.isNaN(value) ? "" : value}
      onChange={(event) => onChange(event.target.valueAsNumber)}
    />
  )
}

function ReceiptForm({ result }: { result: ReceiptResponse }) {
  const { t, lang } = useLanguage()
  const [receipt, setReceipt] = useState(result.receipt)
  // Rows need a key that survives removing one above them.
  const [keys, setKeys] = useState(() => receipt.items.map((_, index) => index))
  const update = (patch: Partial<Receipt>) => setReceipt((current) => ({ ...current, ...patch }))
  const updateItem = (index: number, patch: Partial<Receipt["items"][number]>) =>
    update({ items: receipt.items.map((item, i) => (i === index ? { ...item, ...patch } : item)) })

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("receipt.merchant")} value={receipt.merchant} onChange={(event) => update({ merchant: event.target.value })} />
        <Field label={t("receipt.date")} type="date" value={receipt.date ?? ""} onChange={(event) => update({ date: event.target.value || null })} />
        <NumberField label={t("receipt.total")} value={receipt.total} onChange={(total) => update({ total })} />
        <Field label={t("receipt.currency")} value={receipt.currency} onChange={(event) => update({ currency: event.target.value })} />
        <Field label={t("receipt.category")} className="col-span-2" value={receipt.category} onChange={(event) => update({ category: event.target.value })} />
      </div>
      <ul aria-label={t("receipt.items")} className="space-y-2">
        {receipt.items.map((item, index) => (
          <li key={keys[index]} className="flex items-end gap-2">
            <Field label={t("receipt.item")} className="flex-1" value={item.name} onChange={(event) => updateItem(index, { name: event.target.value })} />
            <NumberField label={t("receipt.qty")} className="w-16" value={item.qty} onChange={(qty) => updateItem(index, { qty })} />
            <NumberField label={t("receipt.unitPrice")} className="w-24" value={item.price} onChange={(price) => updateItem(index, { price })} />
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("receipt.removeItem", { name: item.name || index + 1 })}
              onClick={() => {
                update({ items: receipt.items.filter((_, i) => i !== index) })
                setKeys(keys.filter((_, i) => i !== index))
              }}
            >
              <XIcon />
            </Button>
          </li>
        ))}
      </ul>
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          update({ items: [...receipt.items, { name: "", qty: 1, price: 0 }] })
          setKeys([...keys, Math.max(-1, ...keys) + 1])
        }}
      >
        <PlusIcon />
        {t("receipt.add")}
      </Button>
      <p className="text-xs text-muted-foreground tabular-nums">
        {t("receipt.notSaved")} {result.model}
        {result.usage && `: ${formatUsage(result.usage, lang)}`}
      </p>
    </div>
  )
}

type ReceiptCardProps = { scan: ReceiptScan; onRetry: () => void; onClose: () => void }

export function ReceiptCard({ scan, onRetry, onClose }: ReceiptCardProps) {
  const { t, lang } = useLanguage()
  return (
    <section aria-label={t("receipt.aria")} className="mb-3 flex max-h-[55dvh] flex-col rounded-2xl border bg-card text-card-foreground">
      <div className="flex items-center justify-between gap-2 border-b py-2 pr-2 pl-4">
        <h2 className="text-sm font-medium">{t("receipt.title")}</h2>
        <Button variant="ghost" size="icon" aria-label={t("receipt.close")} onClick={onClose}>
          <XIcon />
        </Button>
      </div>
      <div className="min-h-0 overflow-y-auto p-4">
        {scan.status === "scanning" && <AiStatus state="analyzing" label={t("receipt.scanning")} className="h-7" />}
        {scan.status === "error" && (
          <>
            <p role="alert" className="text-sm text-destructive">
              {errorMessage(scan.error, lang)}
            </p>
            <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>
              <RotateCcwIcon />
              {t("common.retry")}
            </Button>
          </>
        )}
        {scan.status === "done" && <ReceiptForm result={scan.result} />}
      </div>
    </section>
  )
}

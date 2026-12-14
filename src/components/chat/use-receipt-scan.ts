import { useRef, useState } from "react"

import type { ChatError, ReceiptResponse } from "@/lib/chat-protocol"
import { prepareImage, toDataUrl } from "@/lib/image"

export type ReceiptScan =
  | { status: "scanning" }
  | { status: "done"; result: ReceiptResponse }
  | { status: "error"; error: ChatError }

/** One scan at a time. The result lives only as long as the card is open. */
export function useReceiptScan() {
  const [scan, setScan] = useState<ReceiptScan | null>(null)
  const controller = useRef<AbortController>(null)
  const lastFile = useRef<File>(null)

  async function start(file: File, model: string | undefined) {
    controller.current?.abort()
    const { signal } = (controller.current = new AbortController())
    lastFile.current = file
    setScan({ status: "scanning" })
    let next: ReceiptScan
    try {
      const { blob } = await prepareImage(file)
      const image = await toDataUrl(blob)
      const response = await fetch("/api/receipt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image, model }),
        signal,
      })
      const body: ReceiptResponse | { error: ChatError } = await response.json()
      next = "error" in body ? { status: "error", error: body.error } : { status: "done", result: body }
    } catch (cause) {
      // prepareImage explains itself; anything else is the connection.
      const isOwn = cause instanceof Error && cause.constructor === Error
      next = {
        status: "error",
        error: isOwn
          ? // prepareImage already made a localized message; no code translation at display.
            { code: "image", message: (cause as Error).message }
          : { code: "network", message: "Koneksi ke server terputus. Periksa jaringan, lalu coba lagi." },
      }
    }
    if (!signal.aborted) setScan(next)
  }

  return {
    scan,
    start,
    retry: (model: string | undefined) => lastFile.current && start(lastFile.current, model),
    close() {
      controller.current?.abort()
      setScan(null)
    },
  }
}

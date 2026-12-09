import { MAX_IMAGES, MAX_MESSAGE_CHARS, MAX_MESSAGES, type ChatEvent } from "@/lib/chat-protocol"
import { runAgent } from "@/lib/server/agent"
import { chatRequestSchema, imagesIn } from "@/lib/server/chat-request"
import { findModel, resolveThinking } from "@/lib/server/models"
import { errorResponse, readRequest } from "@/lib/server/request"
import { logError, mapError } from "@/lib/server/router"

// Runs on Node.js. `cacheComponents` requires that runtime and rejects an explicit
// `export const runtime`, so there is deliberately none here.

export async function POST(request: Request) {
  const body = await readRequest(
    request,
    chatRequestSchema,
    `Permintaan tidak valid. Maksimal ${MAX_MESSAGES} pesan, ${MAX_MESSAGE_CHARS.toLocaleString("id-ID")} karakter per pesan, serta ${MAX_IMAGES} gambar dengan total 10 MB.`
  )
  if (body instanceof Response) return body

  // Without any model, runAgent reports which settings are missing.
  const model = await findModel(body.model)
  if (!model && body.model) {
    return errorResponse(400, {
      code: "model_unavailable",
      message: "Model yang dipilih tidak tersedia lagi. Pilih model lain.",
    })
  }

  if (model && !model.supportsVision && imagesIn(body.messages).length > 0) {
    return errorResponse(400, {
      code: "model_unavailable",
      message: "Model ini tidak bisa melihat gambar. Pilih model lain, lalu coba lagi.",
    })
  }

  const cancelled = new AbortController()
  const signal = AbortSignal.any([request.signal, cancelled.signal])
  const events = runAgent({
    messages: body.messages,
    model: model?.id ?? "",
    thinking: resolveThinking(model, body.thinking),
    signal,
  })

  // Wait for the provider to accept the request, so that its errors keep their HTTP status.
  let first: IteratorResult<ChatEvent, void>
  try {
    first = await events.next()
  } catch (cause) {
    if (signal.aborted) return new Response(null, { status: 499 })
    logError("chat", cause)
    const { status, error } = mapError(cause)
    return errorResponse(status, error)
  }

  const encoder = new TextEncoder()
  const encode = (event: ChatEvent) => encoder.encode(`${JSON.stringify(event)}\n`)

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      if (first.value) controller.enqueue(encode(first.value))
    },
    async pull(controller) {
      try {
        const next = await events.next()
        if (signal.aborted) return
        if (next.done) controller.close()
        else controller.enqueue(encode(next.value))
      } catch (cause) {
        if (signal.aborted) return
        logError("chat", cause)
        controller.enqueue(encode({ type: "error", error: mapError(cause).error }))
        controller.close()
      }
    },
    cancel() {
      cancelled.abort()
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
      "X-Content-Type-Options": "nosniff",
    },
  })
}

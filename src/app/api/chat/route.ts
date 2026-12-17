import { DEFAULT_THINKING, HEARTBEAT_MS, MAX_IMAGES, MAX_MESSAGE_CHARS, MAX_MESSAGES, type ChatEvent } from "@/lib/chat-protocol"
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

  // A provider that the user added has no list here: its model is whatever the user typed.
  const { provider, preferredModel } = body
  // Without any model, runAgent reports which settings are missing.
  const model = provider ? undefined : await findModel(body.model, preferredModel)
  if (!provider && !model && body.model) {
    return errorResponse(400, {
      code: "model_unavailable",
      message: "Model yang dipilih tidak tersedia lagi. Pilih model lain.",
    })
  }

  const canSee = provider ? provider.vision : (model?.supportsVision ?? true)
  if (!canSee && imagesIn(body.messages).length > 0) {
    return errorResponse(400, {
      code: "model_unavailable",
      message: "Model ini tidak bisa melihat gambar. Pilih model lain, lalu coba lagi.",
    })
  }

  const cancelled = new AbortController()
  const signal = AbortSignal.any([request.signal, cancelled.signal])
  const thinking = !body.model && preferredModel && model?.id !== preferredModel ? DEFAULT_THINKING : body.thinking
  const events = runAgent({
    messages: body.messages,
    model: provider ? body.model! : (model?.id ?? ""),
    thinking: provider ? (provider.thinking ? body.thinking : undefined) : resolveThinking(model, thinking),
    provider,
    personalization: body.personalization,
    signal,
  })
  const custom = Boolean(provider)

  // Wait for the provider to accept the request, so that its errors keep their HTTP status.
  let first: IteratorResult<ChatEvent, void>
  try {
    first = await events.next()
  } catch (cause) {
    if (signal.aborted) return new Response(null, { status: 499 })
    logError("chat", cause, provider?.apiKey)
    const { status, error } = mapError(cause, custom)
    return errorResponse(status, error)
  }

  const encoder = new TextEncoder()
  const encode = (event: ChatEvent) => encoder.encode(`${JSON.stringify(event)}\n`)

  // Tools can run for half a minute without output. An empty line now and then shows the
  // browser that the reply is still alive, so it can tell a dead connection from a slow tool.
  let heartbeat: ReturnType<typeof setInterval> | undefined
  let closed = false
  const close = (controller: ReadableStreamDefaultController<Uint8Array>) => {
    closed = true
    clearInterval(heartbeat)
    controller.close()
  }

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      if (first.value) controller.enqueue(encode(first.value))
      heartbeat = setInterval(() => {
        if (!closed) controller.enqueue(encoder.encode("\n"))
      }, HEARTBEAT_MS)
    },
    async pull(controller) {
      try {
        const next = await events.next()
        if (signal.aborted || closed) return
        if (next.done) close(controller)
        else controller.enqueue(encode(next.value))
      } catch (cause) {
        if (signal.aborted || closed) return
        logError("chat", cause, provider?.apiKey)
        controller.enqueue(encode({ type: "error", error: mapError(cause, custom).error }))
        close(controller)
      }
    },
    cancel() {
      closed = true
      clearInterval(heartbeat)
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

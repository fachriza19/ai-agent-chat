import { findModel, resolveThinking } from "@/lib/server/models"
import { errorResponse, readRequest } from "@/lib/server/request"
import { logError, mapError } from "@/lib/server/router"
import { generateTitle, titleRequestSchema } from "@/lib/server/title"

/** A short title for a new conversation, written by the model that answered it. */
export async function POST(request: Request) {
  const body = await readRequest(request, titleRequestSchema, "Permintaan tidak valid.")
  if (body instanceof Response) return body

  const { provider } = body
  const model = provider ? undefined : await findModel(body.model)
  if (!provider && !model) {
    return errorResponse(400, { code: "model_unavailable", message: "Model yang dipilih tidak tersedia lagi." })
  }

  try {
    const title = await generateTitle({
      message: body.message,
      reply: body.reply,
      model: provider ? body.model! : model!.id,
      // A title needs no thinking, which only costs time.
      thinking: provider ? (provider.thinking ? "off" : undefined) : resolveThinking(model, "off"),
      provider: provider && { baseURL: provider.baseURL, apiKey: provider.apiKey },
      signal: request.signal,
    })
    return Response.json({ title })
  } catch (cause) {
    if (request.signal.aborted) return new Response(null, { status: 499 })
    logError("title", cause, provider?.apiKey)
    const { status, error } = mapError(cause, Boolean(provider))
    return errorResponse(status, error)
  }
}

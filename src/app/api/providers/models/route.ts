import type { ProviderModelsResponse } from "@/lib/chat-protocol"
import { providerConnectionSchema } from "@/lib/server/chat-request"
import { listProviderModels } from "@/lib/server/provider"
import { errorResponse, readRequest } from "@/lib/server/request"
import { logError, mapError } from "@/lib/server/router"

/** Lists a provider's models for the Providers page. The browser cannot: most APIs block CORS. */
export async function POST(request: Request) {
  const body = await readRequest(request, providerConnectionSchema, "Isi base URL dan API key penyedia.")
  if (body instanceof Response) return body

  try {
    const response: ProviderModelsResponse = { models: await listProviderModels(body) }
    return Response.json(response, { headers: { "Cache-Control": "no-store" } })
  } catch (cause) {
    logError("providers", cause, body.apiKey)
    const { status, error } = mapError(cause, true)
    return errorResponse(status, error)
  }
}

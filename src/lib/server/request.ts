import type { z } from "zod"

import type { ChatError } from "../chat-protocol.ts"
import { checkRateLimit, clientIp } from "./rate-limit.ts"

/** Same as the router's own limit. */
const MAX_BODY_BYTES = 32 * 1024 * 1024

export function errorResponse(status: number, error: ChatError, headers?: HeadersInit) {
  return Response.json({ error }, { status, headers })
}

/** Rate limits the caller and validates the body. Returns a Response when it is refused. */
export async function readRequest<T extends z.ZodType>(
  request: Request,
  schema: T,
  invalidMessage: string
): Promise<z.output<T> | Response> {
  const retryAfter = checkRateLimit(clientIp(request.headers))
  if (retryAfter > 0) {
    return errorResponse(
      429,
      { code: "rate_limit", message: `Terlalu banyak permintaan. Coba lagi dalam ${retryAfter} detik.` },
      { "Retry-After": String(retryAfter) }
    )
  }
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) {
    return errorResponse(413, { code: "too_large", message: "Permintaan terlalu besar, maksimal 32 MB." })
  }
  // Requiring JSON forces a CORS preflight, so other sites cannot spend our credits.
  const isJson = request.headers.get("content-type")?.startsWith("application/json")
  const body = schema.safeParse(isJson ? await request.json().catch(() => null) : null)
  return body.success ? body.data : errorResponse(400, { code: "bad_request", message: invalidMessage })
}

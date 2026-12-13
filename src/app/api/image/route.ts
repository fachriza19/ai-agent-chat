import { checkRateLimit, clientIp } from "@/lib/server/rate-limit"
import { imageBytes } from "@/lib/server/tools/image-search"

export async function GET(request: Request) {
  const retryAfter = checkRateLimit(`image:${clientIp(request.headers)}`)
  if (retryAfter) return new Response(null, { status: 429, headers: { "Retry-After": String(retryAfter) } })

  const id = new URL(request.url).searchParams.get("id") ?? ""
  const image = await imageBytes(id, AbortSignal.timeout(15_000)).catch(() => null)
  if (!image) return new Response(null, { status: 404 })

  // sandbox keeps the bytes inert even if they were not really an image.
  return new Response(new Blob(image.bytes, { type: image.type }), {
    headers: {
      "Content-Type": image.type,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  })
}

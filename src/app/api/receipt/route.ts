import { findModel } from "@/lib/server/models"
import { receiptRequestSchema, scanReceipt, TruncatedReceiptError, UnreadableReceiptError } from "@/lib/server/receipt"
import { errorResponse, readRequest } from "@/lib/server/request"
import { logError, mapError } from "@/lib/server/router"

export async function POST(request: Request) {
  const body = await readRequest(request, receiptRequestSchema, "Permintaan tidak valid. Kirim satu foto struk, maksimal 10 MB.")
  if (body instanceof Response) return body

  const model = await findModel(body.model)
  if (model ? !model.supportsVision : body.model) {
    return errorResponse(400, {
      code: "model_unavailable",
      message: model
        ? "Model ini tidak bisa melihat gambar. Pilih model lain, lalu coba lagi."
        : "Model yang dipilih tidak tersedia lagi. Pilih model lain.",
    })
  }

  try {
    const result = await scanReceipt({
      image: body.image,
      model: model?.id ?? "",
      canThink: model?.supportsThinking ?? false,
      signal: request.signal,
    })
    return Response.json(result)
  } catch (cause) {
    if (request.signal.aborted) return new Response(null, { status: 499 })
    if (cause instanceof UnreadableReceiptError) {
      console.error("[receipt] unreadable:", cause instanceof TruncatedReceiptError ? "truncated" : cause.message)
      return errorResponse(422, {
        code: cause instanceof TruncatedReceiptError ? "unreadableTruncated" : "unreadable",
        message:
          cause instanceof TruncatedReceiptError
            ? "Hasilnya terlalu panjang untuk model ini. Pilih model lain, atau foto struknya per bagian."
            : "Struk ini tidak bisa dibaca. Coba foto yang lebih jelas dan tegak.",
      })
    }
    logError("receipt", cause)
    const { status, error } = mapError(cause)
    return errorResponse(status, error)
  }
}

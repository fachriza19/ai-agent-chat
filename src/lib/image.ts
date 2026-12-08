export type PreparedImage = { blob: Blob; width: number; height: number }

const MAX_FILE_BYTES = 32 * 1024 * 1024
const MAX_SIDE = 1600
const JPEG_QUALITY = 0.8

/**
 * Shrinks and re-encodes an image, which also drops metadata such as the GPS position.
 * Throws an Error with a message for the user.
 */
export async function prepareImage(file: File): Promise<PreparedImage> {
  if (!file.type.startsWith("image/")) throw new Error("Hanya file gambar yang bisa ditambahkan.")
  if (file.size > MAX_FILE_BYTES) throw new Error("Ukuran gambar maksimal 32 MB.")

  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("Gambar ini tidak bisa dibaca. Gunakan JPEG, PNG, WebP, atau GIF.")
  })
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext("2d")
  if (!context) throw new Error("Browser ini tidak bisa memproses gambar.")
  // JPEG has no transparency and would turn it black.
  context.fillStyle = "#fff"
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.imageSmoothingQuality = "high"
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY))
  if (!blob) throw new Error("Browser ini tidak bisa memproses gambar.")
  return { blob, width: canvas.width, height: canvas.height }
}

/** Length of the blob as a data URL, without reading it. */
export function dataUrlLength(blob: Blob) {
  return `data:${blob.type};base64,`.length + Math.ceil(blob.size / 3) * 4
}

export function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

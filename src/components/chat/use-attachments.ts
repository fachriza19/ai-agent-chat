import { useState, type ClipboardEvent } from "react"

import { MAX_IMAGES_CHARS, MAX_IMAGES_PER_MESSAGE } from "@/lib/chat-protocol"
import { msg } from "@/lib/i18n-client"
import { dataUrlLength, prepareImage, type PreparedImage } from "@/lib/image"

export type Attachment = PreparedImage & { previewUrl: string }

/** Images picked or pasted for the message being written. */
export function useAttachments() {
  const [images, setImages] = useState<Attachment[]>([])
  const [pending, setPending] = useState(0)
  const [error, setError] = useState<string | null>(null)

  async function add(files: File[]) {
    const accepted = files.slice(0, Math.max(0, MAX_IMAGES_PER_MESSAGE - images.length - pending))
    setError(accepted.length < files.length ? msg("attachments.error.max", { n: MAX_IMAGES_PER_MESSAGE }) : null)
    setPending((count) => count + accepted.length)
    let total = images.reduce((sum, image) => sum + dataUrlLength(image.blob), 0)
    for (const file of accepted) {
      try {
        const image = await prepareImage(file)
        const length = dataUrlLength(image.blob)
        if (total + length > MAX_IMAGES_CHARS) throw new Error(msg("attachments.error.total"))
        total += length
        const previewUrl = URL.createObjectURL(image.blob)
        setImages((current) => [...current, { ...image, previewUrl }])
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : msg("attachments.error.unreadable"))
      } finally {
        setPending((count) => count - 1)
      }
    }
  }

  function remove(image: Attachment) {
    URL.revokeObjectURL(image.previewUrl)
    setImages((current) => current.filter((item) => item !== image))
    setError(null)
  }

  function clear() {
    for (const image of images) URL.revokeObjectURL(image.previewUrl)
    setImages([])
    setError(null)
  }

  function onPaste(event: ClipboardEvent) {
    const { files, types } = event.clipboardData
    const pasted = [...files].filter((file) => file.type.startsWith("image/"))
    // Office apps add a picture of the copied text. The text is what people want then.
    const isRichText = types.includes("text/html") && event.clipboardData.getData("text/plain").trim() !== ""
    if (pasted.length === 0 || isRichText) return
    event.preventDefault()
    void add(pasted)
  }

  return { images, isPreparing: pending > 0, error, add, remove, clear, onPaste }
}

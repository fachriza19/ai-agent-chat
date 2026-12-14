"use client"

import { ImageOffIcon } from "lucide-react"

import type { ImageRef } from "@/lib/chat-store"
import { useLanguage } from "@/lib/i18n-client"
import { useImageUrl } from "@/lib/image-store"
import { cn } from "@/lib/utils"

function MessageImage({ image, small }: { image: ImageRef; small: boolean }) {
  const url = useImageUrl(image.id)
  const { t } = useLanguage()
  if (url === null) {
    return (
      <span className="flex items-center gap-2 rounded-xl border px-3 py-2 text-sm text-muted-foreground">
        <ImageOffIcon className="size-4" />
        {t("image.unavailable")}
      </span>
    )
  }
  return (
    <a href={url} target="_blank" rel="noopener" aria-label={t("image.open")} className="max-w-full rounded-xl">
      {/* eslint-disable-next-line @next/next/no-img-element -- a local blob, nothing to optimise */}
      <img
        src={url}
        alt={t("image.alt")}
        width={image.width}
        height={image.height}
        className={cn("h-auto w-auto max-w-full rounded-xl border bg-muted", small ? "max-h-36" : "max-h-64")}
      />
    </a>
  )
}

export function MessageImages({ images }: { images: ImageRef[] }) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      {images.map((image) => (
        <MessageImage key={image.id} image={image} small={images.length > 1} />
      ))}
    </div>
  )
}

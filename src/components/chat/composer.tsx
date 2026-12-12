"use client"

import { ImagePlusIcon, LightbulbIcon, ReceiptTextIcon, XIcon } from "lucide-react"
import { useMemo, useRef, useState, type RefObject } from "react"

import { Button } from "@/components/ui/button"
import { ModelPicker, type PickerModel } from "@/components/ui/model-picker"
import { PromptBox, type PromptEffort } from "@/components/ui/prompt-box"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { MAX_MESSAGE_CHARS, THINKING_LEVELS, type ModelOption, type ThinkingLevel } from "@/lib/chat-protocol"
import { isCustomModelId } from "@/lib/custom-providers"
import type { PreparedImage } from "@/lib/image"
import { cn } from "@/lib/utils"

import { AttachMenu } from "./attach-menu"
import { useAttachments } from "./use-attachments"

// PromptBox can set effort by how long send is held. The visible control does that job
// here, and a single effort turns the hold gesture off.
const EFFORTS: PromptEffort[] = [{ id: "send", label: "Kirim" }]

const THINKING_LABELS: Record<ThinkingLevel, { name: string; description: string }> = {
  default: { name: "Default", description: "Mengikuti bawaan model" },
  off: { name: "Off", description: "Langsung menjawab, paling cepat" },
  low: { name: "Low", description: "Berpikir singkat" },
  high: { name: "High", description: "Lebih teliti, lebih lambat" },
  max: { name: "Max", description: "Paling teliti dan paling mahal" },
}

/** Default also says which level it is for this model, when that is known. */
function toThinkingOptions(defaultThinking: ModelOption["defaultThinking"]): PickerModel[] {
  return THINKING_LEVELS.map((id) => ({
    id,
    ...THINKING_LABELS[id],
    ...(id === "default" &&
      defaultThinking && { description: `Bawaan model ini: ${THINKING_LABELS[defaultThinking].name}` }),
    // The picker shows this as the heading above the options.
    provider: "Thinking mode",
    icon: (
      <LightbulbIcon
        className={cn("size-4", (id === "default" ? defaultThinking : id) === "off" ? "text-muted-foreground" : "text-signal")}
      />
    ),
  }))
}

const priceFormat = new Intl.NumberFormat("id-ID", { style: "currency", currency: "USD", maximumFractionDigits: 3 })

function toPickerModel({ id, name, provider, supportsVision, supportsThinking, pricePerMillion }: ModelOption): PickerModel {
  return {
    id,
    name,
    provider,
    // Built into the app, as opposed to a model added on the Providers page.
    groupTag: isCustomModelId(id) ? undefined : "Bawaan",
    icon: (
      <span className="grid size-4 place-items-center rounded-[5px] bg-secondary text-[10px] font-semibold text-secondary-foreground">
        {provider[0]}
      </span>
    ),
    badges: [...(supportsVision ? ["Vision"] : []), ...(supportsThinking ? ["Thinking"] : [])],
    description: pricePerMillion
      ? `${priceFormat.format(pricePerMillion.prompt)} masuk, ${priceFormat.format(pricePerMillion.completion)} keluar / 1 jt token`
      : undefined,
  }
}

type ComposerProps = {
  inputRef: RefObject<HTMLTextAreaElement | null>
  busy: boolean
  models: ModelOption[]
  model?: ModelOption
  onModelChange: (id: string) => void
  thinking: ThinkingLevel
  onThinkingChange: (thinking: ThinkingLevel) => void
  onSend: (content: string, images: PreparedImage[]) => void
  onStop: () => void
  onScanReceipt: (file: File) => void
}

export function Composer({
  inputRef,
  busy,
  models,
  model,
  onModelChange,
  thinking,
  onThinkingChange,
  onSend,
  onStop,
  onScanReceipt,
}: ComposerProps) {
  const [draft, setDraft] = useState("")
  const pickerModels = useMemo(() => models.map(toPickerModel), [models])
  const thinkingOptions = useMemo(() => toThinkingOptions(model?.defaultThinking), [model?.defaultThinking])
  const canThink = model?.supportsThinking ?? true
  const canSee = model?.supportsVision ?? true
  const attachments = useAttachments()
  const { images } = attachments
  const fileInput = useRef<HTMLInputElement>(null)
  const receiptInput = useRef<HTMLInputElement>(null)
  const problem =
    images.length > 0 && !canSee
      ? "Model ini tidak bisa melihat gambar. Pilih model lain atau hapus gambarnya."
      : attachments.error

  return (
    <>
      {draft.length >= MAX_MESSAGE_CHARS && (
        <p role="alert" className="px-2 pb-2 text-sm text-destructive">
          Pesan sudah mencapai batas {MAX_MESSAGE_CHARS.toLocaleString("id-ID")} karakter. Teks selebihnya tidak dimasukkan.
        </p>
      )}
      {problem && (
        <p role="alert" className="px-2 pb-2 text-sm text-destructive">
          {problem}
        </p>
      )}
      <PromptBox
        // The field is one line tall, so a tap anywhere on the box that is not a control writes in it.
        onClick={(event) => {
          const target = event.target as Element
          if (!target.closest("button, a, input, textarea, label, [data-slot=model-picker]")) inputRef.current?.focus()
        }}
        value={draft}
        onValueChange={setDraft}
        onSubmit={(content) => {
          onSend(content, images)
          attachments.clear()
        }}
        submittable={
          !attachments.isPreparing && (images.length > 0 ? canSee : draft.trim() !== "")
        }
        attachments={
          images.length > 0 && (
            <ul className="flex flex-wrap gap-2 px-4 pt-4">
              {images.map((image, index) => (
                <li key={image.previewUrl} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element -- a local blob, nothing to optimise */}
                  <img
                    src={image.previewUrl}
                    alt={`Gambar ${index + 1}`}
                    className="size-16 rounded-xl border bg-muted object-cover"
                  />
                  <Button
                    size="icon-xs"
                    aria-label={`Hapus gambar ${index + 1}`}
                    className="absolute -top-2 -right-2 rounded-full"
                    onClick={() => attachments.remove(image)}
                  >
                    <XIcon />
                  </Button>
                </li>
              ))}
            </ul>
          )
        }
        status={busy ? "streaming" : "idle"}
        onStop={onStop}
        efforts={EFFORTS}
        placeholder="Tulis pesan"
        inputRef={inputRef}
        inputProps={{
          "aria-label": "Pesan",
          maxLength: MAX_MESSAGE_CHARS,
          onPaste: attachments.onPaste,
          // Below 16px, iOS zooms the page when the field gets focus.
          className: "max-md:text-base",
        }}
        className="w-full border-input bg-card font-sans text-card-foreground focus-within:border-ring dark:border-input dark:bg-card dark:text-card-foreground"
        actions={
          <>
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(event) => {
                void attachments.add([...(event.target.files ?? [])])
                // Otherwise picking the same file again would not fire a change.
                event.target.value = ""
              }}
            />
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="max-sm:hidden">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Tambah gambar"
                    disabled={!canSee}
                    className="rounded-full text-muted-foreground"
                    onClick={() => fileInput.current?.click()}
                  >
                    <ImagePlusIcon />
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent>
                {canSee ? "Tambah gambar, atau tempel di kotak pesan" : "Model ini tidak bisa melihat gambar"}
              </TooltipContent>
            </Tooltip>
            <input
              ref={receiptInput}
              type="file"
              accept="image/*"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) onScanReceipt(file)
                event.target.value = ""
              }}
            />
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="max-sm:hidden">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Scan struk"
                    disabled={!canSee}
                    className="rounded-full text-muted-foreground"
                    onClick={() => receiptInput.current?.click()}
                  >
                    <ReceiptTextIcon />
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent>{canSee ? "Scan struk" : "Model ini tidak bisa melihat gambar"}</TooltipContent>
            </Tooltip>
            <AttachMenu
              canSee={canSee}
              onAddImage={() => fileInput.current?.click()}
              onScanReceipt={() => receiptInput.current?.click()}
              className="rounded-full text-muted-foreground sm:hidden"
            />
            {model && (
              <ModelPicker
                models={pickerModels}
                value={model.id}
                onChange={onModelChange}
                searchable={models.length > 8}
              />
            )}
            <ModelPicker
              label="Tingkat berpikir"
              models={thinkingOptions}
              value={canThink ? thinking : "off"}
              onChange={(id) => onThinkingChange(id as ThinkingLevel)}
              searchable={false}
              panelWidth={240}
              compact
              disabled={!canThink}
            />
          </>
        }
      />
    </>
  )
}

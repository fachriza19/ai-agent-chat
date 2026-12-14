"use client"

import { ImagePlusIcon, LightbulbIcon, ReceiptTextIcon, XIcon } from "lucide-react"
import { useMemo, useRef, useState, type RefObject } from "react"

import { Button } from "@/components/ui/button"
import { ModelPicker, type PickerModel } from "@/components/ui/model-picker"
import { PromptBox, type PromptEffort } from "@/components/ui/prompt-box"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { MAX_MESSAGE_CHARS, THINKING_LEVELS, type ModelOption, type ThinkingLevel } from "@/lib/chat-protocol"
import { isCustomModelId } from "@/lib/custom-providers"
import { type MessageKey, numberLocale } from "@/lib/i18n"
import { useLanguage } from "@/lib/i18n-client"
import type { PreparedImage } from "@/lib/image"
import { cn } from "@/lib/utils"

import { AttachMenu } from "./attach-menu"
import { useAttachments } from "./use-attachments"

// PromptBox can set effort by how long send is held. The visible control does that job
// here, and a single effort turns the hold gesture off.

/** The labels are dictionary keys, filled in during render with the app's language. */
const THINKING_LABELS: Record<ThinkingLevel, { name: MessageKey; description: MessageKey }> = {
  default: { name: "composer.thinking.default.name", description: "composer.thinking.default.description" },
  off: { name: "composer.thinking.off.name", description: "composer.thinking.off.description" },
  low: { name: "composer.thinking.low.name", description: "composer.thinking.low.description" },
  high: { name: "composer.thinking.high.name", description: "composer.thinking.high.description" },
  max: { name: "composer.thinking.max.name", description: "composer.thinking.max.description" },
}

/** Default also says which level it is for this model, when that is known. */
function toThinkingOptions(defaultThinking: ModelOption["defaultThinking"], t: ReturnType<typeof useLanguage>["t"]): PickerModel[] {
  return THINKING_LEVELS.map((id) => ({
    id,
    name: t(THINKING_LABELS[id].name),
    description: t(THINKING_LABELS[id].description),
    ...(id === "default" &&
      defaultThinking && {
        description: t("composer.thinking.default.for", { level: t(THINKING_LABELS[defaultThinking].name) }),
      }),
    // The picker shows this as the heading above the options.
    provider: "Thinking mode",
    icon: (
      <LightbulbIcon
        className={cn("size-4", (id === "default" ? defaultThinking : id) === "off" ? "text-muted-foreground" : "text-signal")}
      />
    ),
  }))
}

function toPickerModel({ id, name, provider, supportsVision, supportsThinking, pricePerMillion }: ModelOption, lang: ReturnType<typeof useLanguage>["lang"], t: ReturnType<typeof useLanguage>["t"]): PickerModel {
  const price = new Intl.NumberFormat(numberLocale(lang), { style: "currency", currency: "USD", maximumFractionDigits: 3 })
  return {
    id,
    name,
    provider,
    // Built into the app, as opposed to a model added on the Providers page.
    groupTag: isCustomModelId(id) ? undefined : t("composer.group.builtIn"),
    icon: (
      <span className="grid size-4 place-items-center rounded-[5px] bg-secondary text-[10px] font-semibold text-secondary-foreground">
        {provider[0]}
      </span>
    ),
    badges: [...(supportsVision ? ["Vision"] : []), ...(supportsThinking ? ["Thinking"] : [])],
    description: pricePerMillion
      ? t("composer.price", { prompt: price.format(pricePerMillion.prompt), completion: price.format(pricePerMillion.completion) })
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
  const { lang, t } = useLanguage()
  const [draft, setDraft] = useState("")
  const pickerModels = useMemo(() => models.map((model) => toPickerModel(model, lang, t)), [models, lang, t])
  const thinkingOptions = useMemo(() => toThinkingOptions(model?.defaultThinking, t), [model?.defaultThinking, t])
  // PromptBox shows this as the send button's label.
  const efforts = useMemo<PromptEffort[]>(() => [{ id: "send", label: t("composer.send") }], [t])
  const canThink = model?.supportsThinking ?? true
  const canSee = model?.supportsVision ?? true
  const attachments = useAttachments()
  const { images } = attachments
  const fileInput = useRef<HTMLInputElement>(null)
  const receiptInput = useRef<HTMLInputElement>(null)
  const problem =
    images.length > 0 && !canSee
      ? t("composer.visionProblem")
      : attachments.error

  return (
    <>
      {draft.length >= MAX_MESSAGE_CHARS && (
        <p role="alert" className="px-2 pb-2 text-sm text-destructive">
          {t("composer.limit", { n: MAX_MESSAGE_CHARS.toLocaleString(numberLocale(lang)) })}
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
                    alt={t("composer.imageAlt", { n: index + 1 })}
                    className="size-16 rounded-xl border bg-muted object-cover"
                  />
                  <Button
                    size="icon-xs"
                    aria-label={t("composer.removeImage", { n: index + 1 })}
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
        efforts={efforts}
        placeholder={t("composer.placeholder")}
        inputRef={inputRef}
        inputProps={{
          "aria-label": t("composer.inputAria"),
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
                    aria-label={t("composer.addImage")}
                    disabled={!canSee}
                    className="rounded-full text-muted-foreground"
                    onClick={() => fileInput.current?.click()}
                  >
                    <ImagePlusIcon />
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent>
                {canSee ? t("composer.addImageTip") : t("composer.noVisionTip")}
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
                    aria-label={t("composer.scan")}
                    disabled={!canSee}
                    className="rounded-full text-muted-foreground"
                    onClick={() => receiptInput.current?.click()}
                  >
                    <ReceiptTextIcon />
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent>{canSee ? t("composer.scanTip") : t("composer.noVisionTip")}</TooltipContent>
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
              label={t("composer.thinking.aria")}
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

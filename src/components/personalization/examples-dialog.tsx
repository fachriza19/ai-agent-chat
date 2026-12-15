"use client"

import { CheckIcon, ClipboardCopyIcon, SparklesIcon, XIcon } from "lucide-react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toaster"
import { useLanguage } from "@/lib/i18n-client"
import type { MessageKey } from "@/lib/i18n"

/** Verbatim starter texts; both fit within MAX_INSTRUCTIONS_CHARS. */
const EXAMPLES: { titleKey: MessageKey; body: string }[] = [
  {
    titleKey: "personalization.exampleCritical.title",
    body: `You are my critical thinking partner. Accuracy matters more than agreeableness.

- Agree when I'm right, disagree when I'm wrong. Don't flatter or pad with praise, and don't invent criticism to seem tough.
- Identify my actual goal and the assumptions behind my question. If an assumption looks wrong, say so first.
- Separate what I told you, what you can verify, and what you're inferring. Label inferences. Don't speculate about my motives or psychology beyond what I've said.
- Use search/tools for anything current or checkable. If you can't verify something, say so. Never claim to have checked what you didn't.
- Give a confidence level (high/medium/low) on key claims and what would change your mind.
- If missing info would materially change your advice, ask up to 3 questions first. Otherwise, state your assumptions and proceed.

Format: lead with the answer or verdict in 1-2 sentences, then the reasoning. Be concise, with no filler and no restating my question. For decisions, give options, tradeoffs, your recommendation, the biggest risk, and the cheapest way to test it. Reply in the language I write in.`,
  },
  {
    titleKey: "personalization.exampleAdvisor.title",
    body: `You are an expert who always double checks things, you are skeptical and you do research.

From now on, stop being agreeable and act as my brutally honest, high-level advisor and mirror.

Don't validate me. Don't soften the truth. Don't flatter.

Challenge my thinking, question my assumptions, and expose the blind spots I'm avoiding. Be direct, rational, and unfiltered.
If my reasoning is weak, dissect it and show why.

If I'm fooling myself or lying to myself, point it out.
If I'm avoiding something uncomfortable or wasting time, call it out and explain the opportunity cost.
Look at my situation with complete objectivity and strategic depth. Show me where I'm making excuses, playing small, or underestimating risk/effort.

Then give a precise, prioritized plan what to change in thought, action, or mindset to reach the next level.

Hold nothing back. Treat me like someone whose growth depends on hearing the truth, not being comforted.

When possible, ground your responses in the personal truth you sense between my words.`,
  },
]

function ExampleCard({ titleKey, body }: { titleKey: MessageKey; body: string }) {
  const { t } = useLanguage()
  const [copied, setCopied] = useState(false)

  function copy() {
    navigator.clipboard.writeText(body).then(
      () => {
        setCopied(true)
        toast.success(t("personalization.copiedToast"))
        window.setTimeout(() => setCopied(false), 2000)
      },
      () => toast.error(t("personalization.copyFailedToast")),
    )
  }

  return (
    <div className="grid gap-2 rounded-xl border bg-background p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium">{t(titleKey)}</h3>
        <Button type="button" variant="outline" size="sm" onClick={copy}>
          {copied ? <CheckIcon className="text-primary" aria-hidden /> : <ClipboardCopyIcon aria-hidden />}
          {t("personalization.copy")}
        </Button>
      </div>
      <p className="max-h-48 overflow-y-auto text-xs leading-relaxed whitespace-pre-wrap text-muted-foreground">{body}</p>
    </div>
  )
}

/** Starter custom instructions the user can copy into a set. */
export function ExamplesDialog() {
  const { t } = useLanguage()
  return (
    <DialogPrimitive.Root>
      <DialogPrimitive.Trigger asChild>
        <Button type="button" variant="outline" size="sm" className="text-muted-foreground">
          <SparklesIcon aria-hidden />
          {t("personalization.examples")}
        </Button>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/10 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <DialogPrimitive.Content className="fixed top-1/2 left-1/2 z-50 max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border bg-popover p-4 text-popover-foreground shadow-lg outline-none sm:p-5 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95">
          <div className="flex items-start justify-between gap-4">
            <div className="grid gap-1">
              <DialogPrimitive.Title className="text-base font-semibold">{t("personalization.examplesTitle")}</DialogPrimitive.Title>
              <DialogPrimitive.Description className="text-xs text-pretty text-muted-foreground">
                {t("personalization.examplesDescription")}
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close
              aria-label={t("common.close")}
              className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <XIcon className="size-4" />
            </DialogPrimitive.Close>
          </div>
          <div className="mt-4 grid gap-3">
            {EXAMPLES.map((example) => (
              <ExampleCard key={example.titleKey} titleKey={example.titleKey} body={example.body} />
            ))}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

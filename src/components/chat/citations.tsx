"use client"

import { useMemo, useState } from "react"

import {
  InlineCitation,
  InlineCitationCard,
  InlineCitationCardBody,
  InlineCitationCardTrigger,
  InlineCitationSource,
} from "@/components/ui/inline-citation"
import type { RenderLink } from "@/components/ui/streaming-response"
import type { AssistantMessage } from "@/lib/chat-store"
import { useLanguage } from "@/lib/i18n-client"

/** The system prompt asks for citations as `[n](URL)`, so a link whose text is a number is one. */
const CITATION_TEXT = /^\s*\[?\d{1,3}\]?\s*$/

/** The same page can be written with or without a trailing slash, hash, or www. */
function urlKey(url: string): string {
  const parsed = URL.parse(url)
  if (!parsed) return url
  return `${parsed.hostname.replace(/^www\./, "")}${parsed.pathname.replace(/\/+$/, "")}${parsed.search}`
}

function hostnameOf(url: string): string {
  return URL.parse(url)?.hostname.replace(/^www\./, "") ?? url
}

/** A hover card opens only on hover, so a tap opens it too on touch screens. */
function Citation({ href, number, title }: { href: string; number: string; title?: string }) {
  const [open, setOpen] = useState(false)
  const { t } = useLanguage()
  return (
    <InlineCitation>
      <InlineCitationCard open={open} onOpenChange={setOpen}>
        <InlineCitationCardTrigger
          aria-label={t("citation.source", { n: number, host: hostnameOf(href) })}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {hostnameOf(href)}
        </InlineCitationCardTrigger>
        <InlineCitationCardBody>
          <InlineCitationSource title={title} url={href} />
        </InlineCitationCardBody>
      </InlineCitationCard>
    </InlineCitation>
  )
}

/** Shows `[n](URL)` links as inline citations, titled from the pages the tools found or read. */
export function useCitations(message: AssistantMessage): RenderLink {
  const titles = useMemo(() => {
    const map = new Map<string, string>()
    for (const part of message.parts) {
      if (part.type !== "tool") continue
      for (const source of part.result?.sources ?? []) {
        if (source.title && !map.has(urlKey(source.url))) map.set(urlKey(source.url), source.title)
      }
    }
    return map
  }, [message.parts])

  return useMemo<RenderLink>(() => {
    function renderCitation({ href, text }: { href: string; text: string }) {
      if (!CITATION_TEXT.test(text) || !/^https?:/i.test(href)) return null
      return <Citation href={href} number={text.replace(/\D/g, "")} title={titles.get(urlKey(href))} />
    }
    return renderCitation
  }, [titles])
}

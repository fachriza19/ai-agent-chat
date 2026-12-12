"use client"

/**
 * Inline Citation, after shadcn/ui AI Elements (Radix): a hover card on a small secondary
 * button that names the source. https://ui.shadcn.com/docs/ai-elements/radix/inline-citation
 * Changed here: the parts that carousel several sources are left out, since each citation
 * here has one source.
 */

import * as React from "react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"

function InlineCitation({ className, ...props }: React.ComponentProps<"span">) {
  return <span data-slot="inline-citation" className={cn("group inline items-center gap-1", className)} {...props} />
}

function InlineCitationText({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="inline-citation-text"
      className={cn("transition-colors group-hover:bg-accent", className)}
      {...props}
    />
  )
}

function InlineCitationCard(props: React.ComponentProps<typeof HoverCard>) {
  return <HoverCard data-slot="inline-citation-card" openDelay={10} closeDelay={100} {...props} />
}

function InlineCitationCardTrigger({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <HoverCardTrigger asChild>
      <Button
        data-slot="inline-citation-card-trigger"
        variant="secondary"
        size="xs"
        className={cn("ml-0.5 h-5 max-w-40 rounded-full px-2 align-baseline font-normal", className)}
        {...props}
      >
        <span className="truncate">{children}</span>
      </Button>
    </HoverCardTrigger>
  )
}

function InlineCitationCardBody({ className, ...props }: React.ComponentProps<typeof HoverCardContent>) {
  return (
    <HoverCardContent
      data-slot="inline-citation-card-body"
      className={cn("flex w-72 flex-col gap-1", className)}
      {...props}
    />
  )
}

function InlineCitationSource({
  title,
  url,
  description,
  className,
  ...props
}: React.ComponentProps<"div"> & { title?: string; url: string; description?: string }) {
  const hostname = URL.parse(url)?.hostname.replace(/^www\./, "") ?? url
  return (
    <div data-slot="inline-citation-source" className={cn("flex min-w-0 flex-col gap-1", className)} {...props}>
      {title && <p className="line-clamp-2 leading-snug font-medium">{title}</p>}
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="truncate text-xs text-muted-foreground underline-offset-4 hover:underline"
      >
        {hostname}
        <span className="sr-only"> (buka di tab baru)</span>
      </a>
      {description && <p className="line-clamp-3 text-xs text-muted-foreground">{description}</p>}
    </div>
  )
}

function InlineCitationQuote({ className, ...props }: React.ComponentProps<"blockquote">) {
  return (
    <blockquote
      data-slot="inline-citation-quote"
      className={cn("border-l-2 pl-3 text-sm text-muted-foreground italic", className)}
      {...props}
    />
  )
}

export {
  InlineCitation,
  InlineCitationText,
  InlineCitationCard,
  InlineCitationCardTrigger,
  InlineCitationCardBody,
  InlineCitationSource,
  InlineCitationQuote,
}

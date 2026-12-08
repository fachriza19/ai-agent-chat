"use client"

import { WebSearch, type WebSource } from "@/components/ui/web-search"
import type { AssistantPart, ToolPart } from "@/lib/chat-store"

/** WebSearch has no failed state, so failed and interrupted reads stay in ToolActivity. */
export function isPageRead(part: AssistantPart, active: boolean): part is ToolPart {
  return part.type === "tool" && part.name === "fetch_url" && (part.result ? part.result.ok : active)
}

function urlOf({ arguments: raw }: ToolPart): string {
  try {
    return new URL(JSON.parse(raw).url).href
  } catch {
    return ""
  }
}

function toSource(part: ToolPart, index: number): WebSource {
  const url = urlOf(part)
  // The server puts the page title on the first line of the summary.
  const [title, ...excerpt] = part.result?.summary.split("\n") ?? []
  // No favicon on purpose: loading one would tell a third party which pages were read.
  return { id: part.id || String(index), title: title || url, url, snippet: excerpt.join(" ") }
}

/** The pages the agent reads with fetch_url, as a list of sources. */
export function PageReads({ parts }: { parts: ToolPart[] }) {
  const pending = parts.filter((part) => !part.result)
  const label =
    pending.length === 0
      ? `${parts.length} halaman dibaca`
      : pending.length === 1
        ? `Membaca ${URL.parse(urlOf(pending[0]))?.hostname ?? "halaman"}`
        : `Membaca ${pending.length} halaman`

  return (
    <WebSearch
      sources={parts.filter((part) => part.result).map(toSource)}
      status={pending.length > 0 ? "searching" : "done"}
      label={label}
      expected={parts.length}
      className="my-3 w-full first:mt-0"
    />
  )
}

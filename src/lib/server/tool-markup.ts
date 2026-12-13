/**
 * DeepSeek models write their tool calls in their own markup. The gateway turns that into
 * `tool_calls` only when tools may be called: with `tool_choice: "none"`, or when its parser
 * misses, the markup arrives as plain text. It is never meant for the user.
 */
const MARKERS = ["<｜｜DSML｜｜", "<｜DSML｜", "<｜tool▁calls▁begin｜>", "<｜tool▁call▁begin｜>"]
const LONGEST = Math.max(...MARKERS.map((marker) => marker.length))

/** The start of `text` from which it may still grow into a marker, or -1. */
function partialMarkerStart(text: string): number {
  // Only the last few characters can be an unfinished marker.
  for (let start = Math.max(0, text.length - LONGEST + 1); start < text.length; start++) {
    const tail = text.slice(start)
    if (MARKERS.some((marker) => marker.startsWith(tail))) return start
  }
  return -1
}

/**
 * Streams text and drops everything from the first tool-call marker on: the markup comes at
 * the end of a reply, in place of a real tool call. Text that may be the start of a marker is
 * held back until the next chunk shows what it is. `found` says whether markup was dropped.
 */
export function createToolMarkupFilter() {
  let pending = ""
  let found = false

  return {
    get found() {
      return found
    },
    push(delta: string): string {
      if (found) return ""
      const text = pending + delta
      const hit = Math.min(...MARKERS.map((marker) => text.indexOf(marker)).filter((index) => index !== -1))
      if (Number.isFinite(hit)) {
        found = true
        pending = ""
        return text.slice(0, hit)
      }
      const partial = partialMarkerStart(text)
      if (partial === -1) {
        pending = ""
        return text
      }
      pending = text.slice(partial)
      return text.slice(0, partial)
    },
    /** The held-back text, once the stream has ended without a marker. */
    end(): string {
      const rest = pending
      pending = ""
      return rest
    },
  }
}

import { marked, type Token, type Tokens } from "marked"

/** The system prompt asks for this language on text that is meant to be copied, such as an email. */
export const COPY_LANG = "salin"

const COPY_FENCE = /^(`{3,})salin[^\S\n]*\n([\s\S]*?)\n\1[^\S\n]*$/gm

/** For copying a whole reply: the markers around copy-ready text mean nothing elsewhere. */
export function withoutCopyFences(source: string): string {
  return source.replace(COPY_FENCE, "$2")
}

/** Block structure of a Markdown text. `text` is still raw inline Markdown. */
export type MarkdownBlock =
  | { type: "p"; text: string }
  | { type: "h"; level: number; text: string }
  | { type: "quote"; blocks: MarkdownBlock[] }
  | { type: "list"; ordered: boolean; start: number; items: MarkdownBlock[][] }
  | { type: "table"; header: string[]; rows: string[][]; align: (Tokens.Table["align"][number])[] }
  | { type: "code"; lang: string; text: string }
  | { type: "hr" }

function toBlock(token: Token): MarkdownBlock[] {
  switch (token.type) {
    case "space":
    case "def":
    case "checkbox":
      return []
    case "heading": {
      const { depth, text } = token as Tokens.Heading
      return [{ type: "h", level: depth, text }]
    }
    case "code": {
      const { lang, text } = token as Tokens.Code
      return [{ type: "code", lang: lang?.split(/\s/)[0] ?? "", text }]
    }
    case "blockquote":
      return [{ type: "quote", blocks: (token as Tokens.Blockquote).tokens.flatMap(toBlock) }]
    case "list": {
      const { ordered, start, items } = token as Tokens.List
      return [{ type: "list", ordered, start: start === "" ? 1 : start, items: items.map(toItem) }]
    }
    case "table": {
      const { header, rows, align } = token as Tokens.Table
      return [
        {
          type: "table",
          header: header.map((cell) => cell.text),
          rows: rows.map((row) => row.map((cell) => cell.text)),
          align,
        },
      ]
    }
    case "hr":
      return [{ type: "hr" }]
    default: {
      // Paragraphs, the text of tight list items, and raw HTML, which is shown as text.
      const text = ("text" in token ? String(token.text) : token.raw).trim()
      return text ? [{ type: "p", text }] : []
    }
  }
}

function toItem(item: Tokens.ListItem): MarkdownBlock[] {
  const blocks = item.tokens.flatMap(toBlock)
  if (!item.task) return blocks
  const box = item.checked ? "☑" : "☐"
  const [first, ...rest] = blocks
  return first?.type === "p"
    ? [{ ...first, text: `${box} ${first.text.replace(/^\[[ xX]\]\s*/, "")}` }, ...rest]
    : [{ type: "p", text: box }, ...blocks]
}

// "-" below a paragraph reads as a heading until the rest of the list item arrives.
const ONLY_MARKERS = /^(?:[\s\-=*+>#|:]*|\s*\d+[.)]\s*)$/

/** With `final` false, the end of the text is still being written and may be cut off. */
export function parseBlocks(source: string, final: boolean): MarkdownBlock[] {
  let text = source
  if (!final) {
    const lineStart = text.lastIndexOf("\n") + 1
    if (ONLY_MARKERS.test(text.slice(lineStart))) text = text.slice(0, lineStart)
  }
  const blocks = marked.lexer(text, { gfm: true }).flatMap(toBlock)
  // A table is only recognised from its second line on. Until then it is a row of pipes.
  const last = blocks.at(-1)
  if (!final && last?.type === "p" && last.text.startsWith("|")) blocks.pop()
  return blocks
}

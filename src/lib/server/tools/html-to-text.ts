/**
 * Extracts title and readable text from HTML in a single linear pass. Pages are
 * untrusted, so this avoids regexes that could backtrack over the whole document.
 */

const SKIPPED = new Set([
  "script", "style", "noscript", "template", "svg", "iframe", "nav", "footer",
])

const BLOCKS = new Set([
  "address", "article", "aside", "blockquote", "br", "dd", "div", "dl", "dt",
  "figcaption", "figure", "form", "h1", "h2", "h3", "h4", "h5", "h6", "header",
  "hr", "li", "main", "ol", "p", "pre", "section", "table", "tr", "ul",
])

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", copy: "©",
  reg: "®", trade: "™", hellip: "…", mdash: "—", ndash: "–", lsquo: "‘",
  rsquo: "’", ldquo: "“", rdquo: "”", bull: "•", middot: "·", laquo: "«",
  raquo: "»", times: "×", euro: "€",
}

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (match, body: string) => {
    if (body[0] !== "#") return ENTITIES[body.toLowerCase()] ?? match
    const hex = body[1].toLowerCase() === "x"
    const code = hex ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10)
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match
  })
}

export function tidyWhitespace(text: string): string {
  return text
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

/** Index just past the tag's closing ">", ignoring any ">" inside quoted attributes. */
function endOfTag(html: string, from: number): number {
  let quote = ""
  for (let i = from; i < html.length; i++) {
    const char = html[i]
    if (quote) {
      if (char === quote) quote = ""
    } else if (char === '"' || char === "'") {
      quote = char
    } else if (char === ">") {
      return i + 1
    }
  }
  return html.length
}

export function htmlToText(html: string): { title: string; text: string } {
  // ASCII-only lowercasing keeps indexes aligned with the original string.
  const lower = html.replace(/[A-Z]+/g, (run) => run.toLowerCase())
  const tagName = /\/?[a-z][a-z0-9-]*/y
  // Elements known to have no closing tag left, so we never rescan for them.
  const unclosed = new Set<string>()
  const out: string[] = []
  let title = ""
  let position = 0

  while (position < html.length) {
    const open = html.indexOf("<", position)
    if (open === -1) {
      out.push(html.slice(position))
      break
    }
    out.push(html.slice(position, open))

    if (lower.startsWith("<!--", open)) {
      const end = html.indexOf("-->", open + 4)
      position = end === -1 ? html.length : end + 3
      continue
    }

    tagName.lastIndex = open + 1
    const name = tagName.exec(lower)?.[0]
    if (!name) {
      if (html[open + 1] === "!" || html[open + 1] === "?") {
        position = endOfTag(html, open + 1)
      } else {
        out.push("<")
        position = open + 1
      }
      continue
    }

    position = endOfTag(html, open + 1 + name.length)

    const isTitle = name === "title" && !title
    if ((isTitle || SKIPPED.has(name)) && !unclosed.has(name)) {
      const close = lower.indexOf(`</${name}`, position)
      if (close === -1) {
        unclosed.add(name)
      } else {
        if (isTitle) title = tidyWhitespace(decodeEntities(html.slice(position, close)))
        position = endOfTag(html, close + 2)
      }
      continue
    }

    const element = name.startsWith("/") ? name.slice(1) : name
    if (BLOCKS.has(element)) out.push("\n")
    else if (element === "td" || element === "th") out.push(" ")
  }

  return { title, text: tidyWhitespace(decodeEntities(out.join(""))) }
}

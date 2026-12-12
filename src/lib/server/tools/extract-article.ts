import { Readability } from "@mozilla/readability"
import { parseHTML } from "linkedom"

import { htmlToText } from "./html-to-text.ts"

// News pages run 2k to 10k elements. linkedom's parser slows quadratically with nesting, so
// past this we skip the DOM and keep the plain text: 40k nested tags parse in about 0.5 s.
const MAX_ELEMENTS = 40_000
// Real pages nest well under 60 deep. Readability slows quadratically with depth, so a page
// nested thousands deep would hold the server for minutes.
const MAX_DEPTH = 150
// Below this, Readability probably picked a fragment of a page that is not an article.
const MIN_ARTICLE_CHARS = 500

/** Opening tags, an upper bound on elements, counted without building a DOM. */
function countTags(html: string): number {
  let count = 0
  for (let i = html.indexOf("<"); i !== -1 && count <= MAX_ELEMENTS; i = html.indexOf("<", i + 1)) {
    const next = html.charCodeAt(i + 1) | 0x20
    if (next >= 0x61 && next <= 0x7a) count++
  }
  return count
}

/** Stops counting at the limit, so a hostile page costs at most one pass. */
function tooDeep(root: Element): boolean {
  const stack: [Element, number][] = [[root, 0]]
  for (let entry = stack.pop(); entry; entry = stack.pop()) {
    const [element, depth] = entry
    if (depth > MAX_DEPTH) return true
    for (const child of element.children) stack.push([child, depth + 1])
  }
  return false
}

/**
 * Main article text without menus, scripts, and ads. Falls back to the whole page's text
 * when Readability finds no article, such as on listings and home pages.
 */
export function extractArticle(html: string): { title: string; text: string } {
  const page = htmlToText(html)
  let article: ReturnType<Readability["parse"]> = null
  try {
    if (countTags(html) > MAX_ELEMENTS) throw new Error("too many elements")
    const document = parseHTML(html).document as unknown as Document
    if (!tooDeep(document.documentElement)) {
      article = new Readability(document, { maxElemsToParse: MAX_ELEMENTS }).parse()
    }
  } catch {
    // Malformed or oversized documents: the plain-text pass below still works.
  }

  // Readability's HTML goes through htmlToText too, which keeps paragraph breaks.
  const text = article?.content ? htmlToText(article.content).text : ""
  const best = text.length >= MIN_ARTICLE_CHARS || text.length >= page.text.length ? text : page.text
  return { title: article?.title?.trim() || page.title, text: best }
}

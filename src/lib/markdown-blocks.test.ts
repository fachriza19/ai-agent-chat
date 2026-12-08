import assert from "node:assert/strict"
import { test } from "node:test"

import { COPY_LANG, parseBlocks, withoutCopyFences } from "./markdown-blocks.ts"

test("parseBlocks: nested lists, tasks, tables and code", () => {
  const source = "- a\n  - b\n- [x] c\n\n| H | I |\n|---|--:|\n| 1 | **2** |\n\n```ts title\nx\n```\n\n---"
  assert.deepEqual(parseBlocks(source, true), [
    {
      type: "list", ordered: false, start: 1,
      items: [
        [{ type: "p", text: "a" }, { type: "list", ordered: false, start: 1, items: [[{ type: "p", text: "b" }]] }],
        [{ type: "p", text: "☑ c" }],
      ],
    },
    { type: "table", header: ["H", "I"], rows: [["1", "**2**"]], align: [null, "right"] },
    { type: "code", lang: "ts", text: "x" },
    { type: "hr" },
  ])
})

test("parseBlocks: an unfinished end does not flash as something else", () => {
  assert.deepEqual(parseBlocks("Contoh:\n-", false), [{ type: "p", text: "Contoh:" }])
  assert.deepEqual(parseBlocks("Contoh:\n\n| H | I |\n|--", false), [{ type: "p", text: "Contoh:" }])
  assert.equal(parseBlocks("Contoh:\n-", true)[0].type, "h")
})

test("parseBlocks: raw HTML stays text", () => {
  assert.deepEqual(parseBlocks("<img src=x onerror=alert(1)>", true), [
    { type: "p", text: "<img src=x onerror=alert(1)>" },
  ])
})

test("copy-ready text: its own block, also around code, and no markers when copied with the reply", () => {
  const source = "Draf:\n\n```salin\nHalo Bu,\n\n- satu\n```\n\nLalu:\n\n````salin\nPakai:\n```js\nx\n```\n````\n\n```js\ny\n```"
  const code = parseBlocks(source, true).filter((block) => block.type === "code")
  assert.deepEqual(code, [
    { type: "code", lang: COPY_LANG, text: "Halo Bu,\n\n- satu" },
    { type: "code", lang: COPY_LANG, text: "Pakai:\n```js\nx\n```" },
    { type: "code", lang: "js", text: "y" },
  ])
  assert.equal(
    withoutCopyFences(source),
    "Draf:\n\nHalo Bu,\n\n- satu\n\nLalu:\n\nPakai:\n```js\nx\n```\n\n```js\ny\n```"
  )
})

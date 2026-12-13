import assert from "node:assert/strict"
import { test } from "node:test"

import { createToolMarkupFilter } from "./tool-markup.ts"

const DSML = [
  "<｜｜DSML｜｜ calls>",
  '<｜｜DSML｜｜ invoke name="web_search">',
  '<｜｜DSML｜｜ parameter name="query" string="true">PPN PMSE</｜｜DSML｜｜ parameter>',
  "</｜｜DSML｜｜ invoke>",
  "</｜｜DSML｜｜ calls>",
].join("\n")

function run(chunks: string[]) {
  const filter = createToolMarkupFilter()
  const out = chunks.map((chunk) => filter.push(chunk)).join("") + filter.end()
  return { out, found: filter.found }
}

/** Every split point, so a marker cut across chunks is still caught. */
function everySplit(text: string): string[][] {
  return Array.from({ length: text.length - 1 }, (_, i) => [text.slice(0, i + 1), text.slice(i + 1)])
}

test("plain text passes through unchanged, including a lone <", () => {
  const text = "Harga a < b dan <b>tebal</b>, selesai."
  for (const chunks of everySplit(text)) assert.deepEqual(run(chunks), { out: text, found: false })
})

test("DSML tool markup is removed, even when split across chunks", () => {
  const text = `Saya cari dulu.\n\n${DSML}`
  for (const chunks of everySplit(text)) {
    assert.deepEqual(run(chunks), { out: "Saya cari dulu.\n\n", found: true })
  }
})

test("a reply that is only markup leaves no text", () => {
  assert.deepEqual(run([DSML]), { out: "", found: true })
})

test("the older DeepSeek tool-call tokens are removed too", () => {
  const text = "Oke<｜tool▁calls▁begin｜><｜tool▁call▁begin｜>function<｜tool▁sep｜>web_search"
  assert.deepEqual(run([text]), { out: "Oke", found: true })
})

test("a held-back prefix that turns out not to be markup is released", () => {
  assert.deepEqual(run(["a <｜", "x"]), { out: "a <｜x", found: false })
  assert.deepEqual(run(["a <｜"]), { out: "a <｜", found: false })
})

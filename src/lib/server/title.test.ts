import assert from "node:assert/strict"
import { test } from "node:test"

import { cleanTitle } from "./title.ts"

test("cleanTitle strips quotes, labels, markdown and the final period", () => {
  assert.equal(cleanTitle('"Resep rendang padang."'), "Resep rendang padang")
  assert.equal(cleanTitle("Judul: **Debug error CORS**"), "Debug error CORS")
  assert.equal(cleanTitle("Title: “Trip to Bali”"), "Trip to Bali")
})

test("cleanTitle drops reasoning and keeps the first line", () => {
  assert.equal(cleanTitle("<think>hmm, about cooking</think>\nResep rendang\nextra"), "Resep rendang")
  assert.equal(cleanTitle("<think>never closed"), null)
})

test("cleanTitle shortens long titles and rejects empty ones", () => {
  const title = cleanTitle("a".repeat(100))
  assert.equal(title?.length, 60)
  assert.ok(title?.endsWith("…"))
  assert.equal(cleanTitle("  \n "), null)
})

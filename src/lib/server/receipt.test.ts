import assert from "node:assert/strict"
import { test } from "node:test"

import { parseReceipt, UnreadableReceiptError } from "./receipt.ts"

const receipt = {
  merchant: "Toko Maju", date: "2026-12-01", total: 25000, currency: "IDR",
  items: [{ name: "Beras", qty: 2, price: 12500 }], category: "Belanja harian",
}
const parse = (patch: object) => () => parseReceipt(JSON.stringify({ ...receipt, ...patch }))

test("parseReceipt: accepts a valid receipt, with or without a date", () => {
  assert.deepEqual(parse({})(), receipt)
  assert.equal(parse({ date: null })().date, null)
})

test("parseReceipt: rejects anything else", () => {
  for (const run of [
    () => parseReceipt(""),
    () => parseReceipt('{"merchant": "terpoto'),
    parse({ date: "01/12/2026" }),
    parse({ total: "25000" }),
    parse({ items: [{ name: "Beras" }] }),
    parse({ merchant: "", total: 0, items: [], category: "" }),
  ]) {
    assert.throws(run, UnreadableReceiptError)
  }
})

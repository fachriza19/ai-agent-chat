import assert from "node:assert/strict"
import { test } from "node:test"

import { addUsage, formatUsageShort } from "./usage.ts"

const usage = (tokens: number, cost?: number) => ({
  promptTokens: tokens, completionTokens: 1, totalTokens: tokens + 1, ...(cost !== undefined && { cost }),
})

test("addUsage: sums tokens and cost, and keeps an unknown cost unknown", () => {
  assert.equal(addUsage(undefined, undefined), undefined)
  assert.deepEqual(addUsage(undefined, usage(1, 2)), usage(1, 2))
  assert.deepEqual(addUsage(usage(1, 2), usage(3, 4)), { promptTokens: 4, completionTokens: 2, totalTokens: 6, cost: 6 })
  assert.equal(addUsage(usage(1), usage(3, 4))?.cost, 4)
  assert.ok(!("cost" in addUsage(usage(1), usage(3))!))
})

test("formatUsageShort: total tokens and cost only, for narrow screens", () => {
  assert.equal(formatUsageShort(usage(83_447, 0.013), "id"), "83.448 token · US$0,013")
  assert.equal(formatUsageShort(usage(9), "id"), "10 token")
  assert.equal(formatUsageShort(usage(83_447, 0.013), "en"), "83,448 tokens · $0.013")
  assert.equal(formatUsageShort(usage(9), "en"), "10 tokens")
})

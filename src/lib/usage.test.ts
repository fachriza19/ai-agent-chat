import assert from "node:assert/strict"
import { test } from "node:test"

import { addUsage } from "./usage.ts"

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

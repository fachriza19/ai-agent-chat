import assert from "node:assert/strict"
import { test } from "node:test"

import { parseLevels } from "./thinking.ts"

test("parseLevels: keeps valid levels per model and ignores the rest", () => {
  assert.deepEqual(parseLevels('{"a":"off","b":"max","c":"medium","d":1}'), { a: "off", b: "max" })
  for (const saved of [null, "", "null", "high", "{"]) assert.deepEqual(parseLevels(saved), {})
})

import assert from "node:assert/strict"
import { test } from "node:test"

import { levelFor, parseLevels } from "./thinking.ts"

test("parseLevels: keeps valid levels per model and ignores the rest", () => {
  assert.deepEqual(parseLevels('{"a":"off","b":"max","c":"medium","d":1}'), { a: "off", b: "max" })
  assert.deepEqual(parseLevels('{"a":"default"}'), { a: "default" })
  for (const saved of [null, "", "null", "high", "{"]) assert.deepEqual(parseLevels(saved), {})
})

test("levelFor: a model that was never set uses Default, and a saved choice stays", () => {
  assert.equal(levelFor({ a: "high" }, "a"), "high")
  assert.equal(levelFor({ a: "high" }, "b"), "default")
  assert.equal(levelFor({}, undefined), "default")
})

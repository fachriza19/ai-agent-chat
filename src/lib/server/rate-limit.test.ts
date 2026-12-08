import assert from "node:assert/strict"
import { test } from "node:test"

import { checkRateLimit, clientIp } from "./rate-limit.ts"

test("checkRateLimit: limits per key and resets after the window", () => {
  for (let i = 0; i < 20; i++) assert.equal(checkRateLimit("a", 1_000), 0)
  assert.equal(checkRateLimit("a", 1_000), 60)
  assert.equal(checkRateLimit("b", 1_000), 0)
  assert.equal(checkRateLimit("a", 61_000), 0)
})

test("clientIp: uses the hop closest to the server", () => {
  assert.equal(clientIp(new Headers({ "x-forwarded-for": "6.6.6.6, 1.2.3.4" })), "1.2.3.4")
  assert.equal(clientIp(new Headers()), "unknown")
})

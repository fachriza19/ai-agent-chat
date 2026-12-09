import assert from "node:assert/strict"
import { test } from "node:test"

import OpenAI from "openai"

import { buildRequest, describeBadRequest, mapError, MissingConfigError } from "./router.ts"

const base = { model: "m", messages: [] }
const failure = (status: number) => OpenAI.APIError.generate(status, { error: { message: "rahasia" } }, undefined, new Headers())

test("buildRequest: maps the thinking level to an effort", () => {
  assert.deepEqual(buildRequest(base), base)
  assert.deepEqual(buildRequest({ ...base, thinking: "off" }), { ...base, reasoning_effort: "none" })
  assert.deepEqual(buildRequest({ ...base, thinking: "max" }), { ...base, reasoning_effort: "max" })
  assert.deepEqual(buildRequest({ ...base, thinking: "default" }), base)
})

test("mapError: every documented status has its own code and hides provider text", () => {
  const expected = {
    400: "bad_request", 401: "unauthorized", 402: "quota", 403: "model_unavailable",
    404: "model_unavailable", 413: "too_large", 429: "rate_limit", 502: "provider_down",
  }
  for (const [status, code] of Object.entries(expected)) {
    const mapped = mapError(failure(Number(status)))
    assert.equal(mapped.status, Number(status))
    assert.equal(mapped.error.code, code)
    assert.ok(!mapped.error.message.includes("rahasia"))
  }
  assert.notEqual(mapError(failure(403)).error.message, mapError(failure(404)).error.message)
})

test("mapError: errors without an HTTP status", () => {
  const inStream = new OpenAI.APIError(undefined, { code: 429, message: "slow down" }, undefined, undefined)
  assert.equal(mapError(inStream).error.code, "rate_limit")
  assert.equal(mapError(new TypeError("terminated")).error.code, "provider_down")
  assert.equal(mapError(new MissingConfigError()).error.code, "config")
})

test("describeBadRequest: removes the API key and image data", () => {
  assert.equal(
    describeBadRequest("bad sk-123 in data:image/jpeg;base64,AAAA/+== end", "sk-123"),
    "bad [key] in [image] end"
  )
})

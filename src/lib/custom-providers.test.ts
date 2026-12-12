import assert from "node:assert/strict"
import { test } from "node:test"

import { customModelId, isCustomModelId, maskKey, parseProviders, requestTarget, splitModelIds, toModelOptions } from "./custom-providers.ts"

const provider = {
  id: "p1",
  name: "OpenAI",
  baseURL: "https://api.openai.com/v1",
  apiKey: "sk-test-1234567890",
  models: [{ id: "gpt-5-mini", vision: true, thinking: true, tools: true }],
}

test("parseProviders: keeps valid providers and skips the rest", () => {
  assert.deepEqual(parseProviders(null), [])
  assert.deepEqual(parseProviders("not json"), [])
  assert.deepEqual(parseProviders('{"a":1}'), [])
  const saved = JSON.stringify([provider, { id: "p2", name: "", baseURL: "x", apiKey: "y" }, null])
  assert.deepEqual(parseProviders(saved), [provider])
})

test("parseProviders: models default to tools on, vision and thinking off", () => {
  const saved = JSON.stringify([{ ...provider, models: [{ id: "m" }, { id: "" }, "x"] }])
  assert.deepEqual(parseProviders(saved)[0].models, [{ id: "m", vision: false, thinking: false, tools: true }])
})

test("toModelOptions: prefixed ids under the provider's name", () => {
  assert.deepEqual(toModelOptions([{ ...provider, models: [...provider.models, { id: "meta/llama-4", vision: false, thinking: false, tools: false }] }]), [
    { id: "custom:p1:gpt-5-mini", name: "gpt-5-mini", provider: "OpenAI", supportsThinking: true, supportsVision: true },
    { id: "custom:p1:meta/llama-4", name: "llama-4", provider: "OpenAI", supportsThinking: false, supportsVision: false },
  ])
})

test("requestTarget: router ids pass through, custom ids carry the provider", () => {
  assert.deepEqual(requestTarget([provider], "deepseek-flash"), { model: "deepseek-flash" })
  assert.deepEqual(requestTarget([provider], undefined), { model: undefined })
  assert.deepEqual(requestTarget([provider], customModelId("p1", "gpt-5-mini")), {
    model: "gpt-5-mini",
    provider: { baseURL: provider.baseURL, apiKey: provider.apiKey, vision: true, thinking: true, tools: true },
  })
  assert.deepEqual(requestTarget([provider], customModelId("gone", "x")), {})
  assert.ok(isCustomModelId("custom:p1:x"))
  assert.ok(!isCustomModelId("deepseek-flash"))
})

test("maskKey: never shows the middle of a key", () => {
  assert.equal(maskKey("sk-test-1234567890"), "sk-…7890")
  assert.equal(maskKey("short"), "••••")
})

test("splitModelIds: splits on commas and line breaks, trims and drops repeats", () => {
  assert.deepEqual(splitModelIds("gpt-5-mini, gpt-5\r\n\n  o4-mini \ngpt-5,,"), ["gpt-5-mini", "gpt-5", "o4-mini"])
  assert.deepEqual(splitModelIds("meta-llama/llama-4:free"), ["meta-llama/llama-4:free"])
  assert.deepEqual(splitModelIds(" , \n "), [])
})

test("splitModelIds: spaces and semicolons do not split", () => {
  assert.deepEqual(splitModelIds("a b;c"), ["a b;c"])
})

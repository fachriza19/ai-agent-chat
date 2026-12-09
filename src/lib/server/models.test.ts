import assert from "node:assert/strict"
import { test } from "node:test"

import { parseModels, pickModels, resolveThinking } from "./models.ts"

test("parseModels: keeps chat models, converts prices and skips malformed entries", () => {
  const models = parseModels({
    data: [
      { id: "text-embed", mode: "embedding", owned_by: "openai" },
      {
        id: "gemini/flash", mode: "chat", owned_by: "gemini", supports_reasoning: true, supports_vision: true,
        pricing: { prompt: "0.000000500000", completion: "0.000003" },
      },
      { id: "chat-x", mode: "chat", owned_by: "baru", pricing: { prompt: "gratis" } },
      { nope: true },
      null,
    ],
  })
  assert.deepEqual(models, [
    { id: "chat-x", name: "chat-x", provider: "baru", supportsThinking: false, supportsVision: false },
    {
      id: "gemini/flash", name: "flash", provider: "Google", supportsThinking: true, supportsVision: true,
      pricePerMillion: { prompt: 0.5, completion: 3 },
    },
  ])
})

test("parseModels: rejects a body that is not a model list", () => {
  assert.throws(() => parseModels({ error: "x" }))
})

test("pickModels: offers only models that are both allowed and in the router's list", () => {
  const models = parseModels({ data: [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "embed", mode: "embedding" }] })
  const ids = (allowed?: string) => pickModels(models, allowed).map((model) => model.id)
  assert.deepEqual(ids(" c, a ,c"), ["c", "a"])
  assert.deepEqual(ids("a,embed,unknown"), ["a"])
  assert.deepEqual(ids(""), ["a", "b", "c"])
  assert.deepEqual(ids(undefined), ["a", "b", "c"])
})

test("pickModels: without a list, the allowed models have no capabilities", () => {
  const [model] = pickModels([], "a")
  assert.equal(model.id, "a")
  assert.equal(model.supportsVision, false)
  assert.equal(model.supportsThinking, false)
})

test("resolveThinking: Default becomes the model's own level, and any other choice is kept", () => {
  const ids = [
    "deepseek-flash", "deepseek-v4-flash", "deepseek-v4.1-flash-1017", "deepseek-v4.1-flash:fast", "deepseek-v4.1-flash:night",
  ]
  for (const model of parseModels({ data: ids.map((id) => ({ id, supports_reasoning: true })) })) {
    assert.equal(resolveThinking(model, "default"), "high", model.id)
    assert.equal(resolveThinking(model, "off"), "off", model.id)
  }
})

test("resolveThinking: Default stays Default when the model's own level is not known", () => {
  const [model] = parseModels({ data: [{ id: "baru", supports_reasoning: true }] })
  assert.equal(resolveThinking(model, "default"), "default")
  assert.equal(resolveThinking(model, "low"), "low")
})

test("resolveThinking: nothing for a model that cannot think", () => {
  const [model] = parseModels({ data: [{ id: "deepseek-flash", supports_reasoning: false }] })
  assert.equal(resolveThinking(model, "default"), undefined)
  assert.equal(resolveThinking(model, "high"), undefined)
  assert.equal(resolveThinking(undefined, "high"), undefined)
})

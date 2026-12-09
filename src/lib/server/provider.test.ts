import assert from "node:assert/strict"
import { test } from "node:test"

import OpenAI from "openai"

import { chatRequestSchema } from "./chat-request.ts"
import { allowsPrivateProviders, parseProviderUrl, ProviderUrlError } from "./provider.ts"
import { buildRequest, describeBadRequest, mapError } from "./router.ts"

const failure = (status: number) => OpenAI.APIError.generate(status, { error: { message: "rahasia" } }, undefined, new Headers())

test("parseProviderUrl: accepts public https APIs", () => {
  assert.equal(parseProviderUrl("https://api.openai.com/v1", false).href, "https://api.openai.com/v1")
  assert.equal(parseProviderUrl("  https://openrouter.ai/api/v1/ ", false).host, "openrouter.ai")
})

test("parseProviderUrl: refuses internal, insecure and odd URLs", () => {
  for (const url of [
    "http://api.openai.com/v1",
    "https://localhost:11434/v1",
    "https://127.0.0.1/v1",
    "https://10.0.0.5/v1",
    "https://169.254.169.254/latest",
    "https://[::1]/v1",
    "https://user:pass@api.openai.com/v1",
    "https://api.openai.com/v1?key=x",
    "file:///etc/passwd",
    "not a url",
  ]) {
    assert.throws(() => parseProviderUrl(url, false), ProviderUrlError, url)
  }
})

test("parseProviderUrl: local providers only when the server allows them", () => {
  assert.equal(parseProviderUrl("http://localhost:11434/v1", true).port, "11434")
  assert.throws(() => parseProviderUrl("ftp://localhost/v1", true), ProviderUrlError)
  assert.equal(allowsPrivateProviders({}), false)
  assert.equal(allowsPrivateProviders({ ALLOW_PRIVATE_PROVIDERS: "true" }), true)
})

test("buildRequest: other providers get OpenAI's levels", () => {
  const base = { model: "m", messages: [] }
  assert.deepEqual(buildRequest({ ...base, thinking: "max" }, true), { ...base, reasoning_effort: "high" })
  assert.deepEqual(buildRequest({ ...base, thinking: "low" }, true), { ...base, reasoning_effort: "low" })
  assert.deepEqual(buildRequest({ ...base, thinking: "default" }, true), base)
})

test("mapError: a provider's errors point to the Providers page and hide its text", () => {
  for (const status of [400, 401, 403, 404]) {
    const custom = mapError(failure(status), true)
    assert.equal(custom.status, status)
    assert.match(custom.error.message, /Penyedia AI|model lain/)
    assert.ok(!custom.error.message.includes("ARIA_ROUTER"))
    assert.ok(!custom.error.message.includes("rahasia"))
  }
  assert.equal(mapError(failure(429), true).error.code, "rate_limit")
  assert.equal(mapError(new TypeError("terminated"), true).error.code, "provider_down")
  assert.deepEqual(mapError(new ProviderUrlError("Base URL harus memakai https.")), {
    status: 400,
    error: { code: "bad_request", message: "Base URL harus memakai https." },
  })
})

test("describeBadRequest: removes a provider's key", () => {
  assert.equal(describeBadRequest("bad key sk-abc", "sk-abc"), "bad key [key]")
})

test("chatRequestSchema: a provider needs a model and valid flags", () => {
  const messages = [{ role: "user", content: "hai" }]
  const provider = { baseURL: "https://api.openai.com/v1", apiKey: "sk-x", vision: false, thinking: false, tools: true }
  assert.ok(chatRequestSchema.safeParse({ messages, model: "gpt-5-mini", provider }).success)
  assert.ok(!chatRequestSchema.safeParse({ messages, provider }).success)
  assert.ok(!chatRequestSchema.safeParse({ messages, model: "m", provider: { ...provider, apiKey: "" } }).success)
  assert.ok(chatRequestSchema.safeParse({ messages }).success)
})

import assert from "node:assert/strict"
import { test } from "node:test"

import { MAX_NICKNAME_CHARS } from "./chat-protocol.ts"
import { EMPTY_PERSONALIZATION, parsePersonalization, requestPersonalization } from "./personalization.ts"

test("parsePersonalization: unreadable values become the empty settings", () => {
  for (const raw of [null, "", "not json", "null", "42", '"text"']) {
    assert.deepEqual(parsePersonalization(raw), EMPTY_PERSONALIZATION)
  }
})

test("parsePersonalization: keeps strings, cuts them to the limit, and is on unless turned off", () => {
  const raw = JSON.stringify({ nickname: "x".repeat(MAX_NICKNAME_CHARS + 10), about: 3, instructions: "Singkat." })
  assert.deepEqual(parsePersonalization(raw), {
    enabled: true,
    nickname: "x".repeat(MAX_NICKNAME_CHARS),
    about: "",
    instructions: "Singkat.",
  })
  assert.equal(parsePersonalization(JSON.stringify({ enabled: false })).enabled, false)
})

test("requestPersonalization: trimmed, non-empty fields only", () => {
  const settings = { enabled: true, nickname: "  Rizal ", about: "   ", instructions: "Singkat." }
  assert.deepEqual(requestPersonalization(settings), { nickname: "Rizal", instructions: "Singkat." })
})

test("requestPersonalization: nothing when turned off or empty", () => {
  assert.equal(requestPersonalization({ ...EMPTY_PERSONALIZATION, nickname: "Rizal", enabled: false }), undefined)
  assert.equal(requestPersonalization(EMPTY_PERSONALIZATION), undefined)
})

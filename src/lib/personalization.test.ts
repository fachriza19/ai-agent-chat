import assert from "node:assert/strict"
import { test } from "node:test"

import { MAX_INSTRUCTIONS_CHARS, MAX_NICKNAME_CHARS } from "./chat-protocol.ts"
import { EMPTY_PERSONALIZATION, parsePersonalization, requestPersonalization, type PersonalizationSettings } from "./personalization.ts"

test("parsePersonalization: unreadable values become the empty settings", () => {
  for (const raw of [null, "", "not json", "null", "42", '"text"']) {
    assert.deepEqual(parsePersonalization(raw), EMPTY_PERSONALIZATION)
  }
})

test("parsePersonalization: keeps strings, cuts them to the limit, and is on unless turned off", () => {
  const raw = JSON.stringify({
    nickname: "x".repeat(MAX_NICKNAME_CHARS + 10),
    about: 3,
    instructionSlots: ["Singkat.", "x".repeat(MAX_INSTRUCTIONS_CHARS + 5), 42],
    activeSlot: 2,
  })
  assert.deepEqual(parsePersonalization(raw), {
    enabled: true,
    nickname: "x".repeat(MAX_NICKNAME_CHARS),
    about: "",
    instructionSlots: ["Singkat.", "x".repeat(MAX_INSTRUCTIONS_CHARS), ""],
    activeSlot: 2,
  })
  assert.equal(parsePersonalization(JSON.stringify({ enabled: false })).enabled, false)
})

test("parsePersonalization: a legacy instructions string becomes set 1", () => {
  assert.deepEqual(parsePersonalization(JSON.stringify({ enabled: false, instructions: "Lama" })), {
    enabled: false,
    nickname: "",
    about: "",
    instructionSlots: ["Lama", "", ""],
    activeSlot: 0,
  })
})

test("parsePersonalization: out-of-range or fractional activeSlot falls back to set 1", () => {
  for (const activeSlot of [-1, 3, 1.5, "1", null]) {
    assert.equal(parsePersonalization(JSON.stringify({ activeSlot })).activeSlot, 0)
  }
  assert.equal(parsePersonalization(JSON.stringify({ activeSlot: 1 })).activeSlot, 1)
})

test("requestPersonalization: sends the active set, trimmed", () => {
  const settings: PersonalizationSettings = { enabled: true, nickname: "  Rizal ", about: "   ", instructionSlots: ["Formal.", "Santai.", ""], activeSlot: 1 }
  assert.deepEqual(requestPersonalization(settings), { nickname: "Rizal", instructions: "Santai." })
})

test("requestPersonalization: nothing when turned off or empty", () => {
  assert.equal(requestPersonalization({ ...EMPTY_PERSONALIZATION, nickname: "Rizal", enabled: false }), undefined)
  assert.equal(requestPersonalization(EMPTY_PERSONALIZATION), undefined)
})

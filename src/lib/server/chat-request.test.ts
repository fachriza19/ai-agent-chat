import assert from "node:assert/strict"
import { test } from "node:test"

import {
  MAX_ABOUT_CHARS,
  MAX_IMAGES,
  MAX_IMAGES_CHARS,
  MAX_IMAGES_PER_MESSAGE,
  MAX_INSTRUCTIONS_CHARS,
  MAX_NICKNAME_CHARS,
  MAX_REASONING_CHARS,
} from "../chat-protocol.ts"
import { chatRequestSchema } from "./chat-request.ts"

const PREFIX = "data:image/png;base64,"
const PNG = `${PREFIX}iVBORw0KGgo=`
const accepts = (...messages: unknown[]) => chatRequestSchema.safeParse({ messages }).success
const user = (images?: unknown[], content = "") => ({ role: "user", content, images })

test("chatRequestSchema: text, images, or both, but not neither", () => {
  assert.ok(accepts(user(undefined, "halo")))
  assert.ok(accepts(user([PNG])))
  assert.ok(accepts(user([PNG], "apa ini?")))
  assert.ok(!accepts(user()))
  assert.ok(!accepts(user([])))
})

test("chatRequestSchema: only inline images of known types", () => {
  for (const url of ["https://example.com/a.png", "http://localhost/a.png", "data:image/svg+xml;base64,PHN2Zz4=", "data:text/html;base64,PGI+", `${PNG}"`]) {
    assert.ok(!accepts(user([url])), url)
  }
})

test("chatRequestSchema: limits the number of images", () => {
  assert.ok(accepts(user(Array(MAX_IMAGES_PER_MESSAGE).fill(PNG))))
  assert.ok(!accepts(user(Array(MAX_IMAGES_PER_MESSAGE + 1).fill(PNG))))
  const single = user([PNG])
  assert.ok(accepts(...Array(MAX_IMAGES).fill(single)))
  assert.ok(!accepts(...Array(MAX_IMAGES + 1).fill(single)))
})

test("chatRequestSchema: limits the size of all images together", () => {
  const half = PREFIX + "A".repeat(MAX_IMAGES_CHARS / 2 - PREFIX.length)
  assert.ok(accepts(user([half, half])))
  assert.ok(accepts(user([half]), user([half])))
  assert.ok(!accepts(user([half]), user([half, PNG])))
})

test("chatRequestSchema: thinking levels and reasoning of earlier replies", () => {
  const parse = (thinking?: unknown, reasoning?: string) =>
    chatRequestSchema.safeParse({
      messages: [user(undefined, "a"), { role: "assistant", content: "b", reasoning }, user(undefined, "c")],
      thinking,
    })
  assert.equal(parse().data?.thinking, "default")
  assert.equal(parse("default").data?.thinking, "default")
  assert.equal(parse("off", "karena").data?.thinking, "off")
  assert.ok(!parse("medium").success)
  assert.ok(!parse("low", "x".repeat(MAX_REASONING_CHARS + 1)).success)
})

test("chatRequestSchema: personalization is optional, trimmed, and limited", () => {
  const base = { messages: [user(undefined, "halo")] }
  assert.equal(chatRequestSchema.parse(base).personalization, undefined)
  const parsed = chatRequestSchema.parse({ ...base, personalization: { nickname: "  Rizal ", about: "  ", instructions: "Singkat." } })
  assert.deepEqual(parsed.personalization, { nickname: "Rizal", about: undefined, instructions: "Singkat." })
  for (const [key, max] of [["nickname", MAX_NICKNAME_CHARS], ["about", MAX_ABOUT_CHARS], ["instructions", MAX_INSTRUCTIONS_CHARS]] as const) {
    assert.ok(chatRequestSchema.safeParse({ ...base, personalization: { [key]: "x".repeat(max) } }).success, key)
    assert.ok(!chatRequestSchema.safeParse({ ...base, personalization: { [key]: "x".repeat(max + 1) } }).success, key)
  }
})

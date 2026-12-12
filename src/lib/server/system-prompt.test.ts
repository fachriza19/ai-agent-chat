import assert from "node:assert/strict"
import { test } from "node:test"

import { buildSystemPrompt, todayInJakarta } from "./system-prompt.ts"

test("todayInJakarta uses the Jakarta date, not UTC", () => {
  // 18:30 UTC on Friday 11 December is already Saturday 12 December in Jakarta.
  const now = new Date("2026-12-11T18:30:00Z")
  assert.equal(todayInJakarta(now), "Sabtu, 12 Desember 2026")
})

test("the system prompt states today's date with or without search", () => {
  const now = new Date("2026-12-12T03:00:00Z")
  for (const search of [true, false]) {
    const prompt = buildSystemPrompt({ search, now })
    assert.match(prompt, /Hari ini Sabtu, 12 Desember 2026 \(WIB\)/)
  }
})

test("research rules are added only when web search is available", () => {
  const now = new Date("2026-12-12T03:00:00Z")
  const withSearch = buildSystemPrompt({ search: true, now })
  const withoutSearch = buildSystemPrompt({ search: false, now })

  for (const rule of [/sub-pertanyaan/, /sumber primer/, /dua sumber independen/, /tanggal terbit/, /belum terkonfirmasi/]) {
    assert.match(withSearch, rule)
    assert.doesNotMatch(withoutSearch, rule)
  }
  assert.match(withSearch, /web_search/)
  assert.doesNotMatch(withoutSearch, /web_search/)
})

test("citations use the [n](URL) form that the UI shows as inline citations, with or without search", () => {
  for (const search of [true, false]) {
    assert.match(buildSystemPrompt({ search }), /\[n\]\(URL\)/)
  }
})

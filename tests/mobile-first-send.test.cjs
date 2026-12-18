/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS resolves global Playwright via NODE_PATH. */
// With @playwright/test and its browsers installed, run against a local dev server:
// NODE_PATH="$(npm root -g)" node --test tests/mobile-first-send.test.cjs
const assert = require("node:assert/strict")
const { test } = require("node:test")
const { chromium, webkit, devices } = require("@playwright/test")

for (const engine of [webkit, chromium]) {
  test(`${engine.name()}: one tap sends the first message and only a separate tap stops a reply`, async (t) => {
    const browser = await engine.launch()
    t.after(() => browser.close())
    const page = await browser.newPage(devices["iPhone 13"])
    page.setDefaultTimeout(10_000)
    let requests = 0
    const firstReply = Promise.withResolvers()
    await page.route("**/api/**", async (route) => {
      if (!route.request().url().endsWith("/chat")) {
        return route.fulfill({ json: { models: [], defaultModel: null } })
      }
      requests++
      if (requests > 1) return // Keep the second reply pending until Stop.
      await firstReply.promise
      return route.fulfill({
        contentType: "application/x-ndjson",
        body: '{"type":"start","model":"test"}\n{"type":"text","delta":"First answer"}\n{"type":"done","reason":"stop"}\n',
      })
    })

    const hydrated = page.waitForRequest("**/api/models")
    await page.goto(process.env.CHAT_TEST_URL ?? "http://127.0.0.1:4700")
    await hydrated
    const input = page.locator('[data-slot="prompt-box-input"]')
    const button = page.locator('[data-slot="prompt-box-button"]')
    await input.fill("Hello")
    await button.tap()
    firstReply.resolve()
    const finish = () => page.evaluate(() =>
      JSON.parse(localStorage.getItem("ai-agent-chat:conversations:v1"))[0].messages.at(-1).finish
    )
    await page.waitForFunction(() =>
      Boolean(JSON.parse(localStorage.getItem("ai-agent-chat:conversations:v1"))?.[0].messages.at(-1).finish)
    )
    assert.equal(await finish(), "stop")
    await page.getByText("First answer", { exact: true }).first().waitFor()
    assert.equal(requests, 1)

    await input.fill("Follow up")
    const pending = page.waitForRequest("**/api/chat")
    await button.tap()
    await pending
    await page.locator('[data-slot="prompt-box-button"]:enabled').tap()
    await page.locator('[data-slot="prompt-box-button"]:disabled').waitFor()
    assert.equal(await finish(), "stopped")
    assert.equal(requests, 2)
  })
}

import assert from "node:assert/strict"
import { test } from "node:test"

import { isInAppBrowser, isIos } from "./install-platform.ts"

const IPHONE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"
const IPAD_DESKTOP_MODE =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15"
const IPHONE_CHROME =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1"
const IPHONE_INSTAGRAM =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 357.0.0.25.101"
const IPHONE_WHATSAPP =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 WhatsApp/2.24.23.78"
const ANDROID_CHROME =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"

test("isIos: iPhone and iPad, including an iPad that asks for desktop sites", () => {
  assert.equal(isIos(IPHONE_SAFARI, 5), true)
  assert.equal(isIos(IPHONE_CHROME, 5), true)
  assert.equal(isIos(IPAD_DESKTOP_MODE, 5), true)
  // The same user agent on a real Mac, which has no touch screen.
  assert.equal(isIos(IPAD_DESKTOP_MODE, 0), false)
  assert.equal(isIos(ANDROID_CHROME, 5), false)
})

test("isInAppBrowser: browsers inside other apps, which cannot add to the home screen", () => {
  assert.equal(isInAppBrowser(IPHONE_INSTAGRAM), true)
  assert.equal(isInAppBrowser(IPHONE_WHATSAPP), true)
  assert.equal(isInAppBrowser(IPHONE_SAFARI), false)
  // Chrome on iOS 16.4 and later can add to the home screen.
  assert.equal(isInAppBrowser(IPHONE_CHROME), false)
})

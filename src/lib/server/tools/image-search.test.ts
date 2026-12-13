import assert from "node:assert/strict"
import { test } from "node:test"

import { imageTarget, searchImages } from "./image-search.ts"

const signal = new AbortController().signal

const commonsResponse = {
  query: {
    pages: {
      p1: {
        title: "File:Burung garuda.jpg",
        descriptionurl: "https://commons.wikimedia.org/wiki/File:Burung_garuda.jpg",
        imageinfo: [
          {
            thumburl: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Burung.jpg/800px-Burung.jpg",
            extmetadata: {
              Artist: { value: "<span>Sukarno</span>" },
              LicenseShortName: { value: "CC BY-SA 4.0" },
            },
          },
        ],
      },
      // No thumburl, so it must be left out.
      p2: { title: "File:tanpa-thumb.jpg", descriptionurl: "https://commons.wikimedia.org/wiki/File:x.jpg" },
      // A thumb on another host, so it must be rejected.
      p3: {
        title: "File:jahat.jpg",
        descriptionurl: "https://commons.wikimedia.org/wiki/File:jahat.jpg",
        imageinfo: [{ thumburl: "https://evil.example/x.jpg" }],
      },
    },
  },
}

test("image_search: parses results, registers ids, and keeps attribution", async () => {
  const calls: URL[] = []
  const hits = await searchImages("burung garuda", signal, async (input) => {
    calls.push(new URL(String(input instanceof Request ? input.url : input)))
    return new Response(JSON.stringify(commonsResponse), { status: 200 })
  })

  assert.equal(calls.length, 1)
  assert.equal(calls[0].host, "commons.wikimedia.org")
  assert.equal(calls[0].searchParams.get("gsrsearch"), "filetype:bitmap burung garuda")
  assert.equal(hits.length, 1)
  const [hit] = hits
  assert.equal(hit.title, "Burung garuda.jpg")
  assert.equal(hit.artist, "Sukarno")
  assert.equal(hit.license, "CC BY-SA 4.0")
  assert.match(hit.id, /^[0-9a-f-]{36}$/)
  // The id resolves to a thumb on the one trusted host.
  assert.equal(imageTarget(hit.id)?.thumb.startsWith("https://upload.wikimedia.org/"), true)
})

test("imageTarget: rejects unknown, malformed and foreign ids", async () => {
  assert.equal(imageTarget("tidak-ada"), null)
  assert.equal(imageTarget("../etc/passwd"), null)
  assert.equal(imageTarget(`${crypto.randomUUID()} `), null)
  // A syntactically valid id that was never handed out is still unknown.
  assert.equal(imageTarget(crypto.randomUUID()), null)
})

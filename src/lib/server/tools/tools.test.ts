import assert from "node:assert/strict"
import { test } from "node:test"

import { calculate } from "./calculate.ts"
import { getCurrentTime } from "./current-time.ts"
import { fetchUrl, isPublicAddress, parsePublicUrl } from "./fetch-url.ts"
import { htmlToText } from "./html-to-text.ts"
import { runTool, toolDefinitions } from "./index.ts"

const signal = new AbortController().signal

test("calculate: precedence, associativity and functions", () => {
  const cases: [string, number][] = [
    ["1 + 2 * 3", 7],
    ["(1 + 2) * 3", 9],
    ["-2^2", -4],
    ["2^3^2", 512],
    ["2 ** -1", 0.5],
    ["10 - 4 - 3", 3],
    ["10 % 4", 2],
    ["0.1 + 0.2", 0.3],
    ["1.5e3 + .5", 1500.5],
    ["sqrt(16) + max(1, 2, 3)", 7],
    ["2 * PI", 6.28318530717959],
    [" 7 ", 7],
  ]
  for (const [expression, expected] of cases) {
    assert.equal(calculate(expression), expected, expression)
  }
})

test("calculate: rejects anything that is not arithmetic", () => {
  for (const expression of [
    "", "1 +", "(1", "1 2", "1 / 0", "sqrt(-1)", "process.exit()", "constructor(1)",
    "__proto__", "sqrt(1, 2)", "1; 2", "9^9^9^9", "(".repeat(400), "-".repeat(400) + "1",
    "1".repeat(501),
  ]) {
    assert.throws(() => calculate(expression), Error, expression)
  }
})

test("getCurrentTime: formats in the requested zone", () => {
  const now = new Date("2026-01-01T18:30:00Z")
  assert.match(getCurrentTime("Asia/Jakarta", now), /Jumat, 0?2 Januari 2026.*01\.30\.00 WIB/)
  assert.throws(() => getCurrentTime("Mars/Olympus", now), /tidak dikenal/)
})

test("isPublicAddress: blocks internal and special ranges", () => {
  for (const address of [
    "127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254",
    "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255", "::1", "::", "fe80::1", "fc00::1",
    "fd12::1", "::ffff:127.0.0.1", "::ffff:8.8.8.8", "64:ff9b::7f00:1", "2002:7f00:1::",
    "2001:db8::1", "ff02::1", "bukan-ip",
  ]) {
    assert.equal(isPublicAddress(address), false, address)
  }
  for (const address of ["8.8.8.8", "172.32.0.1", "1.1.1.1", "2606:4700::1111"]) {
    assert.equal(isPublicAddress(address), true, address)
  }
})

test("parsePublicUrl: rejects disguised local targets and other schemes", () => {
  for (const url of [
    "http://localhost:3000", "http://app.localhost", "http://LOCALHOST.", "http://127.1",
    "http://0x7f000001", "http://2130706433", "http://0177.0.0.1", "http://[::1]/",
    "http://[::ffff:127.0.0.1]/", "http://169.254.169.254/latest/meta-data",
    "file:///etc/passwd", "ftp://example.com", "http://user:pass@example.com", "bukan url",
  ]) {
    assert.throws(() => parsePublicUrl(url), Error, url)
  }
  assert.equal(parsePublicUrl("https://example.com/a").href, "https://example.com/a")
  assert.throws(() => parsePublicUrl("http://10.0.0.1/", new URL("https://example.com")))
})

test("fetchUrl: refuses local addresses before connecting", async () => {
  await assert.rejects(fetchUrl("http://127.0.0.1:1/"), /internal/)
})

test("htmlToText: extracts title and readable text", () => {
  const page = htmlToText(`<!doctype html><html><head><title>Halo &amp; Dunia</title>
    <style>p{color:red}</style><SCRIPT>var a = "<p>bukan teks</p>"</SCRIPT></head>
    <body><nav>Menu</nav><!-- komentar --><h1 data-x="a > b">Judul</h1>
    <p>Satu&nbsp;dua &#233; 1 < 2</p><footer>Kaki</footer></body></html>`)
  assert.equal(page.title, "Halo & Dunia")
  assert.equal(page.text, "Judul\n\nSatu dua é 1 < 2")
})

test("htmlToText: stays fast on hostile input", () => {
  for (const unit of ["<script", "<script>", "<nav>", "<!--", "<", '<a "']) {
    const started = performance.now()
    htmlToText(unit.repeat(Math.floor(2_000_000 / unit.length)))
    assert.ok(performance.now() - started < 2_000, unit)
  }
})

test("runTool: reports failures instead of throwing", async () => {
  assert.equal((await runTool("nope", "{}", signal)).ok, false)
  assert.equal((await runTool("calculate", "{oops", signal)).ok, false)
  assert.equal((await runTool("calculate", "{}", signal)).ok, false)
  assert.deepEqual(await runTool("calculate", '{"expression":"6*7"}', signal), {
    ok: true, content: "42", summary: "42",
  })
  assert.match((await runTool("get_current_time", "", signal)).content, /Asia\/Jakarta/)
})

test("tool schemas: defaulted parameters stay optional", () => {
  const time = toolDefinitions.find((tool) => tool.function.name === "get_current_time")
  assert.equal(time?.function.parameters?.required, undefined)
})

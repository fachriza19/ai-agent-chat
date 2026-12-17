import type OpenAI from "openai"
import { z } from "zod"

import type { Source } from "../../chat-protocol.ts"

import { calculate, FUNCTION_NAMES } from "./calculate.ts"
import { getCurrentTime } from "./current-time.ts"
import { fetchUrl } from "./fetch-url.ts"
import { searchImages } from "./image-search.ts"
import { configuredSearchProviders, webSearch } from "./web-search.ts"

/**
 * `content` goes to the model, `summary` is the short version shown in the UI. `sources` are
 * the pages it found or read, so the UI can show the ones the answer cites.
 */
export type ToolResult = { ok: boolean; content: string; summary: string; sources?: Source[] }

/** A failure whose `hint` goes to the model only, after the message that the UI shows. */
class ToolError extends Error {
  readonly hint: string
  constructor(message: string, hint: string) {
    super(message)
    this.hint = hint
  }
}

const READ_FAILED_HINT =
  "Gagal membaca URL ini. Jangan menebak atau mengarang isi halamannya. " +
  "Coba URL atau sumber lain, atau sampaikan ke pengguna bahwa halaman ini tidak bisa dibaca."

const SEARCH_FAILED_HINT =
  "Pencarian web gagal. Jangan mengarang hasilnya. Jika kamu tahu URL yang relevan, baca dengan " +
  "fetch_url; jika tidak, sampaikan ke pengguna bahwa pencarian sedang tidak tersedia."

const IMAGES_FAILED_HINT =
  "Pencarian gambar gagal. Jangan mengarang gambarnya. Sampaikan ke pengguna bahwa pencarian " +
  "gambar sedang tidak tersedia, atau jawab dengan teks saja."

type Tool = {
  definition: OpenAI.Chat.Completions.ChatCompletionFunctionTool
  run: (args: unknown, signal: AbortSignal) => Promise<Omit<ToolResult, "ok">>
}

function defineTool<Schema extends z.ZodType>(options: {
  name: string
  description: string
  parameters: Schema
  run: (
    args: z.output<Schema>,
    signal: AbortSignal
  ) => Promise<Omit<ToolResult, "ok">> | Omit<ToolResult, "ok">
}): Tool {
  return {
    definition: {
      type: "function",
      function: {
        name: options.name,
        description: options.description,
        // "input" keeps parameters that have a default optional for the model.
        parameters: z.toJSONSchema(options.parameters, { io: "input" }),
      },
    },
    run: async (args, signal) => options.run(options.parameters.parse(args), signal),
  }
}

const tools = [
  defineTool({
    name: "image_search",
    description:
      "Find freely licensed pictures, e.g. when the user asks to see one. Returns up to 4 " +
      "images, each with a ready markdown line, a link to its source page, the artist and the " +
      "license. Show an image by copying its markdown line into the answer, followed by the " +
      "attribution as plain text linking the source page. Never write an image link yourself: " +
      "only the /api/image links from this tool render.",
    parameters: z.object({
      query: z.string().min(1).max(300).describe("Kata kunci gambar, misalnya: burung garuda"),
    }),
    run: async ({ query }, signal) => {
      let hits
      try {
        hits = await searchImages(query, signal)
      } catch (error) {
        if (signal.aborted) throw error
        throw new ToolError(error instanceof Error ? error.message : "Pencarian gambar gagal", IMAGES_FAILED_HINT)
      }
      if (hits.length === 0) {
        throw new ToolError("Tidak ada gambar yang cocok", "Coba kata kunci lain, atau jawab dengan teks saja.")
      }
      const images = hits.map((hit) => ({
        markdown: `![${hit.alt}](/api/image?id=${hit.id})`,
        title: hit.title,
        page_url: hit.page,
        artist: hit.artist,
        license: hit.license,
      }))
      return {
        sources: hits.map(({ page, title }) => ({ url: page, title })),
        content: JSON.stringify({ images }),
        summary: [`${hits.length} gambar`, ...hits.map((hit) => hit.title)].join("\n"),
      }
    },
  }),
  defineTool({
    name: "get_current_time",
    description: "Get the current date and time in a timezone.",
    parameters: z.object({
      timezone: z
        .string()
        .default("Asia/Jakarta")
        .describe("IANA timezone name, e.g. Asia/Jakarta, Asia/Makassar, Europe/London"),
    }),
    run: ({ timezone }) => {
      const time = getCurrentTime(timezone)
      return { content: time, summary: time }
    },
  }),
  defineTool({
    name: "calculate",
    description:
      "Evaluate an arithmetic expression. Supports + - * / ^ and parentheses, % as modulo " +
      `(write 15 percent as 0.15), pi, e, and ${FUNCTION_NAMES.join(", ")}. ` +
      "log is base 10, angles are in radians. Use . for decimals and no thousands separators.",
    parameters: z.object({
      expression: z.string().describe("For example: (1250000 * 12) * 0.11"),
    }),
    run: ({ expression }) => {
      const result = String(calculate(expression))
      return { content: result, summary: result }
    },
  }),
  defineTool({
    name: "fetch_url",
    description:
      "Read a public web page and return its title and the first ~8,000 characters of its " +
      "main article text, without menus or ads. Fails with a reason on PDFs that cannot be " +
      "extracted, images, block pages, and pages that need JavaScript; then try another source. " +
      "If the result has a note, the text may be incomplete.",
    parameters: z.object({
      url: z.string().describe("Absolute http or https URL"),
    }),
    run: async ({ url }, signal) => {
      let page
      try {
        page = await fetchUrl(url, signal)
      } catch (error) {
        if (signal.aborted) throw error
        throw new ToolError(error instanceof Error ? error.message : "Halaman gagal dibaca", READ_FAILED_HINT)
      }
      const excerpt = page.text.slice(0, 200).replace(/\s+/g, " ")
      // The model cites the URL it asked for, which may differ from the one after redirects.
      const urls = [...new Set([url, page.url])]
      return {
        sources: urls.map((item) => ({ url: item, title: page.title })),
        content: JSON.stringify(page),
        // The UI reads the first line as the title, so it stays even when empty.
        summary: `${page.title}\n${excerpt && `${excerpt}…`}`.trimEnd(),
      }
    },
  }),
]

// Offered to the model only when the server has a key, so it never picks a tool that cannot run.
if (configuredSearchProviders().length > 0) {
  tools.push(
    defineTool({
      name: "web_search",
      description:
        "Search the web for current or specific information and return up to 10 results with " +
        "title, URL, publish date when known, and the passages that match the query. Use it " +
        "instead of guessing URLs, then read the most useful pages with fetch_url when the " +
        "passages are not enough. Write the query like a search engine query, in the language " +
        "of the sources you want.",
      parameters: z.object({
        query: z.string().min(1).max(400).describe("For example: harga BBM Pertamina Desember 2026"),
        mode: z
          .enum(["general", "news", "research"])
          .default("general")
          .describe(
            "news for recent events and headlines, research for technical, scientific or in-depth " +
            "topics (papers, documentation, comparisons), general for everything else"
          ),
        recency: z
          .enum(["day", "week", "month", "year"])
          .optional()
          .describe("Only results published within this period. Leave out when age does not matter"),
        max_results: z.number().int().min(1).max(10).optional().describe("Omit for 10 results; set only to request fewer"),
        domains: z
          .array(
            z
              .string()
              .trim()
              .toLowerCase()
              .regex(/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/, "Isi nama domain saja, misalnya bi.go.id")
          )
          .max(10)
          .optional()
          .describe(
            "Only search these sites, e.g. [\"bi.go.id\"]. Use this instead of the site: operator, " +
            "and only when the user names a site or an official source is clearly needed"
          ),
      }),
      run: async ({ query, mode, recency, max_results, domains }, signal) => {
        let outcome
        try {
          outcome = await webSearch({ query, mode, recency, maxResults: max_results, domains }, signal)
        } catch (error) {
          if (signal.aborted) throw error
          throw new ToolError(error instanceof Error ? error.message : "Pencarian gagal", SEARCH_FAILED_HINT)
        }
        const lines = outcome.results.map(
          (result, index) => `${index + 1}. ${result.title} (${URL.parse(result.url)?.hostname ?? result.url})`
        )
        return {
          sources: outcome.results.map(({ url, title }) => ({ url, title })),
          content: JSON.stringify(outcome),
          summary: [`${outcome.provider} · ${outcome.results.length} hasil`, ...lines].join("\n"),
        }
      },
    })
  )
}

const toolsByName = new Map(tools.map((tool) => [tool.definition.function.name, tool]))

export const toolDefinitions = tools.map((tool) => tool.definition)

/** Never throws: failures go back to the model so it can recover or explain. */
export async function runTool(
  name: string,
  rawArguments: string,
  signal: AbortSignal
): Promise<ToolResult> {
  const fail = (message: string, hint?: string): ToolResult => ({
    ok: false,
    content: hint ? `Error: ${message}. ${hint}` : `Error: ${message}`,
    summary: message,
  })

  const tool = toolsByName.get(name)
  if (!tool) return fail(`Alat "${name}" tidak tersedia`)

  let args: unknown
  try {
    args = JSON.parse(rawArguments || "{}")
  } catch {
    return fail("Argumen bukan JSON yang valid")
  }

  try {
    return { ok: true, ...(await tool.run(args, signal)) }
  } catch (error) {
    if (error instanceof z.ZodError) return fail(`Argumen tidak valid: ${z.prettifyError(error)}`)
    if (error instanceof ToolError) return fail(error.message, error.hint)
    return fail(error instanceof Error ? error.message : "Alat gagal dijalankan")
  }
}

import type OpenAI from "openai"
import { z } from "zod"

import { calculate, FUNCTION_NAMES } from "./calculate.ts"
import { getCurrentTime } from "./current-time.ts"
import { fetchUrl } from "./fetch-url.ts"

/** `content` goes to the model, `summary` is the short version shown in the UI. */
export type ToolResult = { ok: boolean; content: string; summary: string }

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
      "Fetch a public web page over HTTP GET and return its title and the first ~8,000 " +
      "characters of readable text.",
    parameters: z.object({
      url: z.string().describe("Absolute http or https URL"),
    }),
    run: async ({ url }, signal) => {
      const page = await fetchUrl(url, signal)
      const excerpt = page.text.slice(0, 200).replace(/\s+/g, " ")
      return {
        content: JSON.stringify(page),
        summary: [page.title, excerpt && `${excerpt}…`].filter(Boolean).join("\n"),
      }
    },
  }),
]

const toolsByName = new Map(tools.map((tool) => [tool.definition.function.name, tool]))

export const toolDefinitions = tools.map((tool) => tool.definition)

/** Never throws: failures go back to the model so it can recover or explain. */
export async function runTool(
  name: string,
  rawArguments: string,
  signal: AbortSignal
): Promise<ToolResult> {
  const fail = (message: string): ToolResult => ({
    ok: false,
    content: `Error: ${message}`,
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
    return fail(error instanceof Error ? error.message : "Alat gagal dijalankan")
  }
}

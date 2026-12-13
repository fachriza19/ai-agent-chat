import "server-only"

import type OpenAI from "openai"

import type { ChatEvent, ChatRequestMessage, Personalization, ThinkingLevel, TokenUsage } from "../chat-protocol.ts"
import { addUsage } from "../usage.ts"
import type { ProviderConnection } from "./provider.ts"
import { streamChat, toTokenUsage } from "./router.ts"
import { buildSystemPrompt } from "./system-prompt.ts"
import { createToolMarkupFilter } from "./tool-markup.ts"
import { runTool, toolDefinitions } from "./tools/index.ts"

const canSearch = toolDefinitions.some((tool) => tool.function.name === "web_search")

const MAX_STEPS = 5
const MAX_TOKENS = 4096
// Reasoning counts too. On a hard question it alone used up 4096 tokens and left no answer.
const MAX_TOKENS_THINKING = 16_384

type Message = OpenAI.Chat.Completions.ChatCompletionMessageParam
type AssistantMessage = OpenAI.Chat.Completions.ChatCompletionAssistantMessageParam
type PendingToolCall = { id: string; name: string; arguments: string }

/**
 * Sent on the last step. `tool_choice: "none"` alone is not enough: DeepSeek then writes the
 * tool call it still wants as text. Tested on deepseek-flash with the real system prompt after
 * four failed reads: 4 of 4 replies were markup with no message or with it as a system
 * message, and 4 of 4 were answers with it as a user message. Leaving the tools out is worse.
 */
const LAST_STEP_MESSAGE: Message = {
  role: "user",
  content:
    "Batas pemakaian alat untuk pertanyaan ini sudah tercapai, jadi alat tidak bisa dipanggil lagi. " +
    "Jawab pengguna sekarang hanya dengan informasi dari hasil alat yang sudah ada. Sebutkan dengan " +
    "jujur bagian yang belum terkonfirmasi atau halaman yang gagal dibaca.",
}

// A gateway extension that is not part of the OpenAI types.
type GatewayDelta = OpenAI.Chat.Completions.ChatCompletionChunk.Choice.Delta & {
  reasoning_content?: string | null
}

/** `reasoning_content` is DeepSeek's and not in the SDK's types. */
function withReasoning(message: AssistantMessage, reasoning: string | undefined): Message {
  return reasoning ? ({ ...message, reasoning_content: reasoning } as AssistantMessage) : message
}

function toMessage(message: ChatRequestMessage): Message {
  if (message.role === "assistant") {
    return withReasoning({ role: "assistant", content: message.content }, message.reasoning)
  }
  if (!message.images?.length) return { role: "user", content: message.content }
  return {
    role: "user",
    content: [
      ...message.images.map((url) => ({ type: "image_url" as const, image_url: { url } })),
      ...(message.content ? [{ type: "text" as const, text: message.content }] : []),
    ],
  }
}

/**
 * Runs one user turn: call the model, run any tools it asks for, feed the results back,
 * and repeat until it answers. Throws on provider errors and on abort.
 */
export async function* runAgent(options: {
  messages: ChatRequestMessage[]
  /** Must already be checked against the list of allowed models. */
  model: string
  /** Undefined for models that cannot think. */
  thinking?: ThinkingLevel
  /** A provider that the user added. Without it the request goes to Aria Router. */
  provider?: ProviderConnection & { tools: boolean }
  /** What the user wrote about themselves in Personalisasi. */
  personalization?: Personalization
  signal: AbortSignal
}): AsyncGenerator<ChatEvent, void, undefined> {
  const { model, thinking, provider, personalization, signal } = options
  const useTools = provider?.tools ?? true
  const system = buildSystemPrompt({ search: useTools && canSearch, personalization })
  const messages: Message[] = [{ role: "system", content: system }, ...options.messages.map(toMessage)]
  let usage: TokenUsage | undefined

  for (let step = 1; step <= MAX_STEPS; step++) {
    const last = step === MAX_STEPS
    const stream = await streamChat(
      {
        model,
        messages: last && useTools ? [...messages, LAST_STEP_MESSAGE] : messages,
        thinking,
        // Other providers keep their own limit: OpenAI's reasoning models reject max_tokens.
        ...(!provider && { max_tokens: thinking && thinking !== "off" ? MAX_TOKENS_THINKING : MAX_TOKENS }),
        ...(useTools && {
          tools: toolDefinitions,
          // On the last step the model has to answer with what it already has.
          ...(last && { tool_choice: "none" as const }),
        }),
      },
      signal,
      provider && { baseURL: provider.baseURL, apiKey: provider.apiKey }
    )
    if (step === 1) yield { type: "start", model }

    let text = ""
    let reasoning = ""
    let finishReason: string | null = null
    let stepUsage: OpenAI.CompletionUsage | null = null
    const toolCalls: PendingToolCall[] = []
    const markup = createToolMarkupFilter()

    for await (const chunk of stream) {
      if (chunk.usage) stepUsage = chunk.usage
      const choice = chunk.choices[0]
      if (!choice) continue
      if (choice.finish_reason) finishReason = choice.finish_reason

      const delta: GatewayDelta = choice.delta
      if (delta.reasoning_content) {
        reasoning += delta.reasoning_content
        yield { type: "reasoning", delta: delta.reasoning_content }
      }
      const visible = delta.content ? markup.push(delta.content) : ""
      if (visible) {
        text += visible
        yield { type: "text", delta: visible }
      }
      for (const part of delta.tool_calls ?? []) {
        const call = (toolCalls[part.index] ??= { id: "", name: "", arguments: "" })
        if (part.id) call.id = part.id
        if (part.function?.name) call.name = part.function.name
        call.arguments += part.function?.arguments ?? ""
      }
    }
    // The SDK ends the iterator quietly on abort instead of throwing.
    signal.throwIfAborted()
    const rest = markup.end()
    if (rest) {
      text += rest
      yield { type: "text", delta: rest }
    }

    if (stepUsage) {
      usage = addUsage(usage, toTokenUsage(stepUsage))
      if (usage) yield { type: "usage", usage }
    }

    const calls = toolCalls.filter(Boolean)
    if (calls.length === 0) {
      if (markup.found) console.warn(`[agent] dropped tool-call markup from the text on step ${step}`)
      // On the last step, markup means the model still wanted a tool it was not allowed to call.
      const reason = finishReason === "length" ? "length" : last && markup.found ? "max_steps" : "stop"
      yield { type: "done", reason }
      return
    }
    if (last) break

    const reply: AssistantMessage = {
      role: "assistant",
      content: text || null,
      tool_calls: calls.map((call) => ({
        id: call.id,
        type: "function",
        function: { name: call.name, arguments: call.arguments },
      })),
    }
    messages.push(withReasoning(reply, reasoning))
    for (const call of calls) yield { type: "tool_call", ...call }

    const results = await Promise.all(
      calls.map((call) => runTool(call.name, call.arguments, signal))
    )
    signal.throwIfAborted()
    for (const [index, result] of results.entries()) {
      const { id } = calls[index]
      messages.push({ role: "tool", tool_call_id: id, content: result.content })
      yield {
        type: "tool_result",
        id,
        ok: result.ok,
        summary: result.summary,
        ...(result.sources?.length && { sources: result.sources }),
      }
    }
  }

  yield { type: "done", reason: "max_steps" }
}

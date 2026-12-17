/**
 * Conversations live in this module and are mirrored to localStorage. Keeping them
 * outside React lets a reply keep streaming while another conversation is open.
 */
import { useSyncExternalStore } from "react"

import {
  MAX_IMAGES,
  MAX_IMAGES_CHARS,
  MAX_MESSAGE_CHARS,
  MAX_MESSAGES,
  MAX_REASONING_CHARS,
  STALL_MS,
  type ChatError,
  type ChatEvent,
  type ChatRequestMessage,
  type FinishReason,
  type Personalization,
  type ProviderTarget,
  type Source,
  type ThinkingLevel,
  type TokenUsage,
} from "@/lib/chat-protocol"
import { dataUrlLength, toDataUrl, type PreparedImage } from "@/lib/image"
import { deleteImages, loadImage, saveImage } from "@/lib/image-store"
import { addUsage } from "@/lib/usage"

const STORAGE_KEY = "ai-agent-chat:conversations:v1"

export type ToolPart = {
  type: "tool"
  id: string
  name: string
  arguments: string
  result?: { ok: boolean; summary: string; sources?: Source[] }
}
export type AssistantPart = { type: "text" | "reasoning"; text: string } | ToolPart

/** The image itself is in the image store under this id. */
export type ImageRef = { id: string; width: number; height: number }
export type UserMessage = { id: string; role: "user"; content: string; images?: ImageRef[] }
export type AssistantMessage = {
  id: string
  role: "assistant"
  parts: AssistantPart[]
  /** Reported by the server, since the model can change between messages. */
  model?: string
  usage?: TokenUsage
  error?: ChatError
  /** Missing on a message that is not active means the page closed mid-reply. */
  finish?: FinishReason | "stopped"
}
export type Message = UserMessage | AssistantMessage

export type Conversation = {
  id: string
  title: string
  /** Set once the model has written the title, so it is asked only once. */
  titled?: boolean
  updatedAt: number
  messages: Message[]
  /** Spent on replies that were asked again, which are no longer in `messages`. */
  discardedUsage?: TokenUsage
}

/** What the agent is doing in a conversation. Absent means idle. */
export type AgentPhase = "thinking" | "streaming"

type State = {
  /** Most recently updated first. */
  conversations: Conversation[]
  phases: Record<string, AgentPhase>
  saveFailed: boolean
}

const EMPTY: State = { conversations: [], phases: {}, saveFailed: false }

let state = EMPTY
let loaded = false
const listeners = new Set<() => void>()
const requests = new Map<string, AbortController>()

// --- Persistence -----------------------------------------------------------

function readStorage(): Conversation[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")
    if (!Array.isArray(saved)) return []
    return saved.filter((item) => typeof item?.id === "string" && Array.isArray(item.messages))
  } catch {
    return []
  }
}

function save() {
  let saveFailed = false
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.conversations))
  } catch {
    saveFailed = true
  }
  if (saveFailed !== state.saveFailed) setState({ saveFailed })
}

function onStorage(event: StorageEvent) {
  if (event.key !== STORAGE_KEY && event.key !== null) return
  // Another tab saved. Take its version, except for replies being written here.
  const active = state.conversations.filter((item) => requests.has(item.id))
  const others = readStorage().filter((item) => !requests.has(item.id))
  setState({ conversations: sortByRecent([...active, ...others]) })
}

function onPageHide() {
  if (requests.size > 0) save()
}

// --- React binding ---------------------------------------------------------

function setState(patch: Partial<State>) {
  state = { ...state, ...patch }
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    window.addEventListener("storage", onStorage)
    window.addEventListener("pagehide", onPageHide)
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      window.removeEventListener("storage", onStorage)
      window.removeEventListener("pagehide", onPageHide)
    }
  }
}

function getSnapshot() {
  if (!loaded) {
    loaded = true
    state = { ...state, conversations: readStorage() }
  }
  return state
}

export function useChatStore() {
  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY)
}

// --- Updates ---------------------------------------------------------------

// crypto.randomUUID is missing on plain http, e.g. when testing from a phone on the LAN.
function createId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function sortByRecent(conversations: Conversation[]) {
  return conversations.toSorted((a, b) => b.updatedAt - a.updatedAt)
}

function updateMessages(id: string, update: (messages: Message[]) => Message[]) {
  setState({
    conversations: state.conversations.map((item) =>
      item.id === id ? { ...item, messages: update(item.messages) } : item
    ),
  })
}

function setPhase(id: string, phase: AgentPhase | null) {
  if ((state.phases[id] ?? null) === phase) return
  const phases = { ...state.phases }
  if (phase) phases[id] = phase
  else delete phases[id]
  setState({ phases })
}

function applyEvent(message: AssistantMessage, event: ChatEvent): AssistantMessage {
  const { parts } = message
  switch (event.type) {
    case "start":
      return { ...message, model: event.model }
    case "reasoning":
    case "text": {
      const { type, delta } = event
      const last = parts.at(-1)
      return last?.type === type
        ? { ...message, parts: [...parts.slice(0, -1), { type, text: last.text + delta }] }
        : { ...message, parts: [...parts, { type, text: delta }] }
    }
    case "tool_call":
      return {
        ...message,
        parts: [...parts, { type: "tool", id: event.id, name: event.name, arguments: event.arguments }],
      }
    case "tool_result":
      return {
        ...message,
        parts: parts.map((part) =>
          part.type === "tool" && part.id === event.id
            ? { ...part, result: { ok: event.ok, summary: event.summary, ...(event.sources && { sources: event.sources }) } }
            : part
        ),
      }
    case "usage":
      return { ...message, usage: event.usage }
    case "done":
      return { ...message, finish: event.reason }
    case "error":
      return { ...message, error: event.error }
  }
}

function phaseAfter(event: ChatEvent): AgentPhase | null {
  if (event.type === "text") return "streaming"
  if (event.type === "reasoning" || event.type === "tool_call" || event.type === "tool_result") return "thinking"
  return null
}

// --- Talking to the server -------------------------------------------------

export function messageText(message: Message): string {
  if (message.role === "user") return message.content
  return joinParts(message, "text")
}

function joinParts(message: AssistantMessage, type: "text" | "reasoning") {
  return message.parts.flatMap((part) => (part.type === type ? [part.text] : [])).join("\n\n")
}

/** Everything spent on a conversation, as far as the gateway reported it. */
export function conversationUsage({ messages, discardedUsage }: Conversation): TokenUsage | undefined {
  return messages.reduce(
    (total, message) => (message.role === "assistant" ? addUsage(total, message.usage) : total),
    discardedUsage
  )
}

/**
 * The most recent messages that fit the server's limits, starting with a user message.
 * Without vision only the newest message keeps its images, so that the server can say
 * that the model does not see them.
 */
async function toRequestMessages(messages: Message[], vision: boolean): Promise<ChatRequestMessage[]> {
  const recent = messages
    .filter((message) => messageText(message).trim() || (message.role === "user" && message.images?.length))
    .slice(-MAX_MESSAGES)
  const turns = recent.slice(recent.findIndex((message) => message.role === "user"))

  const result: ChatRequestMessage[] = []
  let imagesLeft = MAX_IMAGES
  let charsLeft = MAX_IMAGES_CHARS
  for (const message of turns.toReversed()) {
    const text = messageText(message)
    if (message.role === "assistant") {
      const reasoning = joinParts(message, "reasoning").slice(0, MAX_REASONING_CHARS)
      result.unshift({ role: "assistant", content: text.slice(0, MAX_MESSAGE_CHARS), ...(reasoning && { reasoning }) })
      continue
    }
    if (!message.images?.length) {
      result.unshift({ role: "user", content: text.slice(0, MAX_MESSAGE_CHARS) })
      continue
    }
    const wanted = vision || result.length === 0 ? message.images.slice(0, imagesLeft) : []
    const stored = await Promise.all(wanted.map((image) => loadImage(image.id)))
    // Older images are left out when the newer ones already fill the request.
    const blobs = stored.filter((blob) => {
      if (!blob || dataUrlLength(blob) > charsLeft) return false
      charsLeft -= dataUrlLength(blob)
      return true
    }) as Blob[]
    imagesLeft -= blobs.length
    const missing = message.images.length - blobs.length
    const note = missing > 0 ? `\n\n[${missing} gambar tidak disertakan]` : ""
    result.unshift({
      role: "user",
      content: (text.slice(0, MAX_MESSAGE_CHARS - note.length) + note).trim(),
      images: await Promise.all(blobs.map(toDataUrl)),
    })
  }
  return result
}

/**
 * `onData` is called for every chunk, heartbeats included. An abort cancels the reader itself:
 * a read on a connection that died while the phone slept may otherwise never settle.
 */
async function* readEvents(
  body: ReadableStream<Uint8Array>,
  signal: AbortSignal,
  onData: () => void
): AsyncGenerator<ChatEvent[]> {
  const reader = body.pipeThrough(new TextDecoderStream() as ReadableWritablePair<string, Uint8Array>).getReader()
  const cancel = () => void reader.cancel(signal.reason).catch(() => {})
  signal.addEventListener("abort", cancel, { once: true })
  let buffer = ""
  try {
    for (;;) {
      const { done, value } = await reader.read()
      signal.throwIfAborted()
      if (done) return
      onData()
      const lines = (buffer + value).split("\n")
      buffer = lines.pop() ?? ""
      const events = lines.filter(Boolean).map((line) => JSON.parse(line) as ChatEvent)
      if (events.length > 0) yield events
    }
  } finally {
    signal.removeEventListener("abort", cancel)
  }
}

const NETWORK_ERROR: ChatError = {
  code: "network",
  message: "Koneksi ke server terputus. Periksa jaringan, lalu coba lagi.",
}

const STALLED_ERROR: ChatError = {
  code: "network_stalled",
  message: "Koneksi ke server terputus di tengah jawaban, misalnya karena layar terkunci atau jaringan berganti. Coba lagi.",
}

/** The abort reason when the stream went silent, which a phone's dead connection can do forever. */
const STALLED = new Error("stalled")

/**
 * An absent model means the server's default. `vision` tells whether it can see images.
 * `provider` is set for a model of a provider that the user added.
 */
export type ReplyOptions = {
  thinking: ThinkingLevel
  model?: string
  /** Saved router model before the browser has a catalog. It may no longer be offered. */
  preferredModel?: string
  provider?: ProviderTarget
  vision: boolean
  /** Read when the reply starts, so a change in settings applies to the next message. */
  personalization?: Personalization
}

async function requestReply(id: string, { vision, ...options }: ReplyOptions) {
  const conversation = state.conversations.find((item) => item.id === id)
  if (!conversation || requests.has(id)) return

  const reply: AssistantMessage = { id: createId(), role: "assistant", parts: [] }
  const updateReply = (update: (message: AssistantMessage) => AssistantMessage) =>
    updateMessages(id, (messages) =>
      messages.map((message) =>
        message.id === reply.id && message.role === "assistant" ? update(message) : message
      )
    )

  const controller = new AbortController()
  requests.set(id, controller)
  let lastData = Date.now()
  const checkStall = () => {
    if (Date.now() - lastData > STALL_MS) controller.abort(STALLED)
  }
  // Timers are paused while a phone sleeps, so the check runs again when the page comes back.
  let watchdog: ReturnType<typeof setInterval> | undefined
  const onVisible = () => {
    if (document.visibilityState === "visible") checkStall()
  }
  setPhase(id, "thinking")
  updateMessages(id, (messages) => [...messages, reply])
  save()

  try {
    const messages = await toRequestMessages(conversation.messages, vision)
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages, ...options }),
      signal: controller.signal,
    })

    if (!response.ok || !response.body) {
      const body = await response.json().catch(() => null)
      updateReply((message) => ({ ...message, error: body?.error ?? NETWORK_ERROR }))
      return
    }

    lastData = Date.now()
    watchdog = setInterval(checkStall, 5_000)
    document.addEventListener("visibilitychange", onVisible)
    let ended = false
    for await (const events of readEvents(response.body, controller.signal, () => (lastData = Date.now()))) {
      updateReply((message) => events.reduce(applyEvent, message))
      const phase = events.map(phaseAfter).findLast(Boolean)
      if (phase) setPhase(id, phase)
      ended ||= events.some((event) => event.type === "done" || event.type === "error")
    }
    if (!ended) updateReply((message) => ({ ...message, error: NETWORK_ERROR }))
    else void requestTitle(id, options)
  } catch {
    updateReply((message) =>
      controller.signal.reason === STALLED
        ? { ...message, error: STALLED_ERROR }
        : controller.signal.aborted
          ? { ...message, finish: "stopped" }
          : { ...message, error: NETWORK_ERROR }
    )
  } finally {
    clearInterval(watchdog)
    document.removeEventListener("visibilitychange", onVisible)
    requests.delete(id)
    setPhase(id, null)
    save()
  }
}

/**
 * After the first reply, asks the same model for a short title. The first words of the
 * message stay the title when that fails.
 */
async function requestTitle(id: string, { model, provider }: Omit<ReplyOptions, "vision">) {
  const conversation = state.conversations.find((item) => item.id === id)
  if (!conversation || conversation.titled) return
  const [first, reply, ...rest] = conversation.messages
  if (rest.length > 0 || first?.role !== "user" || reply?.role !== "assistant" || reply.error) return
  const message = first.content.trim()
  if (!message) return

  try {
    const response = await fetch("/api/title", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: message.slice(0, 2_000),
        reply: messageText(reply).slice(0, 2_000),
        model: reply.model ?? model,
        provider,
      }),
    })
    if (!response.ok) return
    const { title } = (await response.json()) as { title: string | null }
    if (!title) return
    setState({
      conversations: state.conversations.map((item) => (item.id === id ? { ...item, title, titled: true } : item)),
    })
    save()
  } catch {
    // The first words of the message stay the title.
  }
}

// --- Actions ---------------------------------------------------------------

/** Adds a user message and starts the reply. Returns the conversation's id. */
export function sendMessage(
  id: string | null,
  content: string,
  images: PreparedImage[],
  options: ReplyOptions
): string {
  const existing = state.conversations.find((item) => item.id === id)
  const message: UserMessage = { id: createId(), role: "user", content }
  if (images.length > 0) {
    message.images = images.map(({ blob, width, height }) => {
      const imageId = createId()
      saveImage(imageId, blob)
      return { id: imageId, width, height }
    })
  }
  const conversation: Conversation = {
    id: existing?.id ?? createId(),
    title: existing?.title ?? (content.replace(/\s+/g, " ").slice(0, 80) || "Gambar"),
    updatedAt: Date.now(),
    messages: [...(existing?.messages ?? []), message],
  }
  setState({
    conversations: [
      conversation,
      ...state.conversations.filter((item) => item.id !== conversation.id),
    ],
  })
  void requestReply(conversation.id, options)
  return conversation.id
}

/** Discards the last reply and asks again. */
export function retryReply(id: string, options: ReplyOptions) {
  if (requests.has(id)) return
  setState({
    conversations: state.conversations.map((item) => {
      const last = item.messages.at(-1)
      if (item.id !== id || last?.role !== "assistant") return item
      return {
        ...item,
        messages: item.messages.slice(0, -1),
        discardedUsage: addUsage(item.discardedUsage, last.usage),
      }
    }),
  })
  void requestReply(id, options)
}

export function stopReply(id: string) {
  requests.get(id)?.abort()
}

export function deleteConversation(id: string) {
  stopReply(id)
  const messages = state.conversations.find((item) => item.id === id)?.messages ?? []
  deleteImages(messages.flatMap((message) => (message.role === "user" ? (message.images ?? []) : [])).map((image) => image.id))
  setState({ conversations: state.conversations.filter((item) => item.id !== id) })
  save()
}

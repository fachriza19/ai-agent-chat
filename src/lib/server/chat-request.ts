import { z } from "zod"

import {
  DEFAULT_THINKING,
  MAX_ABOUT_CHARS,
  MAX_IMAGES,
  MAX_IMAGES_CHARS,
  MAX_IMAGES_PER_MESSAGE,
  MAX_INSTRUCTIONS_CHARS,
  MAX_MESSAGE_CHARS,
  MAX_MESSAGES,
  MAX_NICKNAME_CHARS,
  MAX_REASONING_CHARS,
  THINKING_LEVELS,
} from "../chat-protocol.ts"

// Only inline data. A web address would let a request make the provider fetch any URL.
export const imageSchema = z
  .string()
  .max(MAX_IMAGES_CHARS)
  .regex(/^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/)

const message = z.discriminatedUnion("role", [
  z
    .object({
      role: z.literal("user"),
      content: z.string().max(MAX_MESSAGE_CHARS),
      images: z.array(imageSchema).max(MAX_IMAGES_PER_MESSAGE).optional(),
    })
    .refine(({ content, images }) => content !== "" || images?.length),
  z.object({
    role: z.literal("assistant"),
    content: z.string().min(1).max(MAX_MESSAGE_CHARS),
    reasoning: z.string().max(MAX_REASONING_CHARS).optional(),
  }),
])

/** A provider that the user added in the browser. Checked again when it is used. */
export const providerConnectionSchema = z.object({
  baseURL: z.string().trim().min(1).max(500),
  apiKey: z.string().trim().min(1).max(1_000),
})

/** What the user said the model can do. The provider has the last word. */
export const providerTargetSchema = providerConnectionSchema.extend({
  vision: z.boolean(),
  thinking: z.boolean(),
  tools: z.boolean(),
})

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || undefined)
    .optional()

/** What the user wrote about themselves. Empty fields are dropped. */
export const personalizationSchema = z.object({
  nickname: text(MAX_NICKNAME_CHARS),
  about: text(MAX_ABOUT_CHARS),
  instructions: text(MAX_INSTRUCTIONS_CHARS),
})

export const chatRequestSchema = z.object({
  messages: z
    .array(message)
    .min(1)
    .max(MAX_MESSAGES)
    .refine((messages) => messages.at(-1)?.role === "user")
    .refine((messages) => {
      const images = imagesIn(messages)
      return images.length <= MAX_IMAGES && images.reduce((sum, image) => sum + image.length, 0) <= MAX_IMAGES_CHARS
    }),
  thinking: z.enum(THINKING_LEVELS).default(DEFAULT_THINKING),
  model: z.string().max(200).optional(),
  preferredModel: z.string().max(200).optional(),
  provider: providerTargetSchema.optional(),
  personalization: personalizationSchema.optional(),
}).refine(({ model, provider }) => !provider || Boolean(model))

export function imagesIn(messages: z.output<typeof message>[]): string[] {
  return messages.flatMap((item) => (item.role === "user" ? (item.images ?? []) : []))
}

import { connection } from "next/server"

import type { ModelsResponse } from "@/lib/chat-protocol"
import { getModels } from "@/lib/server/models"

export async function GET() {
  // Without this the response could be prerendered at build time and never change.
  await connection()
  const body: ModelsResponse = await getModels()
  return Response.json(body)
}

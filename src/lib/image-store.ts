/**
 * Images of sent messages. They live in IndexedDB because localStorage, which holds the
 * conversations, only fits about 5 MB.
 */
import { useEffect, useState } from "react"

const STORE = "images"

// Also the fallback for this visit when IndexedDB is blocked or full.
const memory = new Map<string, Blob>()
let database: Promise<IDBDatabase> | undefined

function toPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  database ??= (async () => {
    const request = indexedDB.open("ai-agent-chat", 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    return toPromise(request)
  })()
  return toPromise(run((await database).transaction(STORE, mode).objectStore(STORE)))
}

export function saveImage(id: string, blob: Blob) {
  memory.set(id, blob)
  withStore("readwrite", (store) => store.put(blob, id)).catch(() => {})
}

export async function loadImage(id: string): Promise<Blob | undefined> {
  const blob = memory.get(id) ?? (await withStore<Blob | undefined>("readonly", (store) => store.get(id)).catch(() => undefined))
  if (blob) memory.set(id, blob)
  return blob
}

export function deleteImages(ids: string[]) {
  for (const id of ids) {
    memory.delete(id)
    withStore("readwrite", (store) => store.delete(id)).catch(() => {})
  }
}

/** Undefined while loading, null when the image is gone. */
export function useImageUrl(id: string): string | null | undefined {
  const [url, setUrl] = useState<string | null>()
  useEffect(() => {
    let objectUrl: string | undefined
    let cancelled = false
    loadImage(id).then((blob) => {
      if (cancelled) return
      objectUrl = blob && URL.createObjectURL(blob)
      setUrl(objectUrl ?? null)
    })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [id])
  return url
}

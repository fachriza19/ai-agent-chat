export function getCurrentTime(timezone: string, now = new Date()): string {
  try {
    const local = new Intl.DateTimeFormat("id-ID", {
      timeZone: timezone,
      dateStyle: "full",
      timeStyle: "long",
    }).format(now)
    return `${local} (${timezone})`
  } catch {
    throw new Error(
      `Zona waktu "${timezone}" tidak dikenal. Gunakan nama IANA, misalnya Asia/Jakarta.`
    )
  }
}

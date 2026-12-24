import type { BoardCompetition, CTFdSource } from "@/api"

const hourMs = 60 * 60 * 1000

type NextSync =
  | { state: "due" }
  | { state: "planned"; at: string }
  /** CTFd rejected the credential. */
  | { state: "stopped" }
  | { state: "over" }

/** The server syncs from the start of the competition, and once within the hour after its end. */
export function nextSyncOf(
  { next_sync_at, last_success_at }: CTFdSource,
  { starts_at, ends_at }: BoardCompetition,
  now: number
): NextSync {
  if (!next_sync_at) return { state: "stopped" }
  const at =
    starts_at && Date.parse(starts_at) > Date.parse(next_sync_at)
      ? starts_at
      : next_sync_at
  if (ends_at) {
    const end = Date.parse(ends_at)
    const succeededAfterEnd =
      last_success_at !== null && Date.parse(last_success_at) >= end
    const latest = Math.max(Date.parse(at), now)
    if (latest >= end && (succeededAfterEnd || latest >= end + hourMs)) {
      return { state: "over" }
    }
  }
  return Date.parse(at) <= now ? { state: "due" } : { state: "planned", at }
}

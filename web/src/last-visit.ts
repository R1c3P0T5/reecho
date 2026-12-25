import { getChanges } from "@/api"

const breakMs = 30 * 60_000

type Visit = {
  /** The last event of the visit before, null on the first visit. */
  since: number | null
  /** The last event of this visit so far. */
  seen: number
  /** When the page was last in use. */
  at: number
}

const keyOf = (userId: string, competitionId: string) =>
  `visit:${userId}:${competitionId}`

function stored(key: string): Visit | undefined {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "") ?? undefined
  } catch {
    // Nothing is stored, or the browser blocks storage.
    return undefined
  }
}

const sinceOf = (last: Visit | undefined, now: number) => {
  const isAfterBreak = last !== undefined && now - last.at > breakMs
  return (isAfterBreak ? last.seen : last?.since) ?? null
}

/** The last event of the visit before the one at `now`, null on the first visit. */
export const lastEventBefore = (
  userId: string,
  competitionId: string,
  now: number
) => sinceOf(stored(keyOf(userId, competitionId)), now)

/** Keeps the visit going, or starts one after a break. Gives the last event of the visit before. */
export function recordVisit(
  userId: string,
  competitionId: string,
  seen: number,
  now: number
) {
  const key = keyOf(userId, competitionId)
  const last = stored(key)
  const since = sinceOf(last, now)
  // A tab in the background can lag behind another one.
  const visit: Visit = {
    since,
    seen: Math.max(seen, last?.seen ?? 0),
    at: now,
  }
  try {
    localStorage.setItem(key, JSON.stringify(visit))
  } catch {
    // Every visit is then the first one.
  }
  return since
}

type ChangesRequest = {
  competitionId: string
  /** The last event of the visit before. */
  since: number
}

export const loadChangesSince = ({ competitionId, since }: ChangesRequest) =>
  getChanges(competitionId, since)

import type { Challenge } from "@/api"
import { keptPerUser } from "@/kept-per-user"

/** The state of a challenge as this browser last got it. */
type NotedState = {
  state: string
  since: number
  /** Since when it is in the state of its latest change, 0 before the first one. */
  changed: number
}

/** Work turns open into doing and back, which is no change to tell about. */
const standingOf = ({ state }: Challenge) =>
  state === "doing" ? "open" : state

/** The times that the start or end of work can give an open challenge. */
const workTimes = ({ claims, last_claim_ended_at }: Challenge) =>
  [
    last_claim_ended_at,
    ...claims.flatMap((claim) => [
      claim.started_at,
      claim.ended_at,
      claim.expires_at,
    ]),
  ].map((time) => Date.parse(time ?? ""))

function observed(
  known: NotedState | undefined,
  challenge: Challenge
): NotedState {
  const state = standingOf(challenge)
  const since = Date.parse(challenge.state_since)
  if (!known) return { state, since, changed: 0 }
  // An answer can be older than what another tab has noted.
  const isOld = since < known.since
  if (isOld || (state === known.state && since === known.since)) return known
  const isWork =
    state === "open" &&
    known.state === "open" &&
    workTimes(challenge).includes(since)
  // Also a move back to an earlier state is a change.
  return { state, since, changed: isWork ? known.changed : since }
}

const isNotedState = (value: unknown): value is NotedState => {
  const { state, since, changed } = (value ?? {}) as Partial<NotedState>
  return (
    typeof state === "string" &&
    typeof since === "number" &&
    typeof changed === "number"
  )
}

const isTime = (value: unknown): value is number => typeof value === "number"

// Noting and opening write apart, so that a tab that notes late does not undo what another one has seen.
const noted = keptPerUser("noted-states:", isNotedState)
/** The time of the newest state of each challenge that the user has seen. */
const seen = keptPerUser("seen-states:", isTime)

export const hasUnseenState = (userId: string, challengeId: string) =>
  (noted.of(userId)[challengeId]?.changed ?? 0) >
  (seen.of(userId)[challengeId] ?? 0)

/** Notes which challenges have changed their state. One that is new to this browser has not. */
export function noteStates(userId: string, challenges: Challenge[]) {
  const states = noted.of(userId)
  noted.keep(
    userId,
    challenges.flatMap((challenge) => {
      const known = states[challenge.id]
      const next = observed(known, challenge)
      return next === known ? [] : [[challenge.id, next]]
    })
  )
}

export function markStateSeen(userId: string, challenge: Challenge) {
  const since = Date.parse(challenge.state_since)
  if (since <= (seen.of(userId)[challenge.id] ?? 0)) return
  seen.keep(userId, [[challenge.id, since]])
}

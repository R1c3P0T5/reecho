import type { Challenge } from "@/api"
import { needsAttention } from "@/claims"

/** Since it got stuck, or since its last claim ended. */
const waitingSince = (challenge: Challenge) => {
  if (challenge.state === "stuck") return Date.parse(challenge.state_since)
  return Math.max(
    ...[
      challenge.state_since,
      challenge.last_claim_ended_at ?? challenge.state_since,
      // The board can still hold claims that have run out by now.
      ...challenge.claims.map(
        ({ ended_at, expires_at }) => ended_at ?? expires_at
      ),
    ].map((time) => Date.parse(time))
  )
}

/** Stuck ones go first, then those that have waited longest. */
export const challengesNeedingAttention = (
  challenges: Challenge[],
  now: number
) =>
  challenges
    .filter((challenge) => needsAttention(challenge, now))
    .map((challenge) => ({ challenge, since: waitingSince(challenge) }))
    .sort(
      (one, other) =>
        Number(other.challenge.state === "stuck") -
          Number(one.challenge.state === "stuck") || one.since - other.since
    )

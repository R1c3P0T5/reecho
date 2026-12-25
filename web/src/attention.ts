import type { Challenge } from "@/api"
import { needsAttention } from "@/claims"

/** When the last claim ended, or the challenge came to its state after that. */
const waitingSince = (challenge: Challenge) =>
  Math.max(
    ...[
      challenge.state_since,
      challenge.last_claim_ended_at ?? challenge.state_since,
      // The board can still hold claims that have run out by now.
      ...challenge.claims.map(
        ({ ended_at, expires_at }) => ended_at ?? expires_at
      ),
    ].map((time) => Date.parse(time))
  )

/** The started challenges without a running claim. Stuck ones go first, then the longest unclaimed ones. */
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

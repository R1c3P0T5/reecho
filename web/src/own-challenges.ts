import type { BoardChallenge } from "@/api"
import { activeClaims, hasExpiredClaim, withShownState } from "@/claims"

/** Unfinished challenges that a member or a client of theirs works on, then those where their claim expired. */
export function ownChallenges(
  challenges: BoardChallenge[],
  userId: string,
  now: number
) {
  const withClaims = challenges
    .filter(({ state }) => state !== "solved" && state !== "closed")
    .map((challenge) => ({
      challenge: withShownState(challenge, now),
      claims: activeClaims(challenge.claims, now).filter(
        ({ actor }) => actor.user.id === userId
      ),
    }))
  return [
    ...withClaims.filter(({ claims }) => claims.length > 0),
    ...withClaims.filter(
      ({ challenge, claims }) =>
        claims.length === 0 && hasExpiredClaim(challenge, userId, now)
    ),
  ]
}

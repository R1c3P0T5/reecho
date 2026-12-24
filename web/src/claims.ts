import type { Challenge, Claim } from "@/api"

/** The claims that still run. A claim runs out without an answer from the server. */
export const activeClaims = (claims: Claim[], now: number) =>
  claims.filter(
    ({ ended_at, expires_at }) => !ended_at && Date.parse(expires_at) > now
  )

/** Started, but nobody works on it now. */
export const isUnclaimed = ({ state, claims }: Challenge, now: number) =>
  (state === "doing" || state === "stuck") &&
  activeClaims(claims, now).length === 0

export const withClaim = <Kind extends Challenge>(
  challenge: Kind,
  claim: Claim
): Kind => ({
  ...challenge,
  claims: [...challenge.claims.filter(({ id }) => id !== claim.id), claim],
})

/** The server starts an open challenge that somebody works on. */
export function withStartedWork<Kind extends Challenge>(
  challenge: Kind,
  claim: Claim
): Kind {
  const claimed = withClaim(challenge, claim)
  return challenge.state === "open"
    ? {
        ...claimed,
        state: "doing",
        state_since: claim.started_at,
        state_note: "",
      }
    : claimed
}

import type { Actor, Challenge, Claim } from "@/api"

/** The claims that still run. A claim runs out without an answer from the server. */
export const activeClaims = (claims: Claim[], now: number) =>
  claims.filter(
    ({ ended_at, expires_at }) => !ended_at && Date.parse(expires_at) > now
  )

/** Started, but nobody works on it now. */
export const isUnclaimed = ({ state, claims }: Challenge, now: number) =>
  (state === "doing" || state === "stuck") &&
  activeClaims(claims, now).length === 0

export const actorName = ({ user, agent }: Actor) =>
  agent ? `${user.name} / ${agent.name}` : user.name

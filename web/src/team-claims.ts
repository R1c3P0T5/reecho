import type { TeamClaim } from "@/api"

/** The events that change the active claims of a team or what is told of them. */
export const teamClaimEvents = [
  "claimed",
  "claim_renewed",
  "claim_released",
  "claim_expired",
  "member_changed",
  "challenge_updated",
  "challenge_moved",
  "challenge_deleted",
  "competition_changed",
] as const

/** A claim can expire before the server tells it. */
export const unexpired = (claims: TeamClaim[], now: number) =>
  claims.filter(({ expires_at }) => Date.parse(expires_at) > now)

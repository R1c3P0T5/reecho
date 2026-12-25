import type { Competition, TeamClaim } from "@/api"

/** The time that counts as the present: a competition that is over stays at its end. */
export const nowOrEnd = (
  { ends_at }: Pick<Competition, "ends_at">,
  now: number
) => (ends_at ? Math.min(now, Date.parse(ends_at)) : now)

export function phaseOf(
  { starts_at, ends_at }: Pick<Competition, "starts_at" | "ends_at">,
  now: number
) {
  if (ends_at && Date.parse(ends_at) <= now) return "over"
  if (!starts_at) return "unscheduled"
  return Date.parse(starts_at) <= now ? "running" : "upcoming"
}

/** A competition without a start is running while someone works on it. */
export function isRunning(
  competition: Pick<Competition, "id" | "starts_at" | "ends_at">,
  claims: Pick<TeamClaim, "competition">[],
  now: number
) {
  const phase = phaseOf(competition, now)
  return (
    phase === "running" ||
    (phase === "unscheduled" &&
      claims.some((claim) => claim.competition === competition.id))
  )
}

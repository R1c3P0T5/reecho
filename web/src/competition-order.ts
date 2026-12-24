import type { Competition } from "@/api"
import { phaseOf } from "@/competition-phase"

const phases = ["running", "upcoming", "unscheduled", "over"] as const

const timeOf = (time: string | null) =>
  time ? Date.parse(time) : Number.POSITIVE_INFINITY

/** Running ones first, then what comes next, then what ended last. */
export function orderCompetitions<T extends Competition>(
  competitions: T[],
  now: number
) {
  const rank = (competition: T) => {
    const phase = phaseOf(competition, now)
    const end = timeOf(competition.ends_at)
    const time = {
      running: end,
      upcoming: timeOf(competition.starts_at),
      unscheduled: end,
      over: -end,
    }[phase]
    return { phase: phases.indexOf(phase), time }
  }
  return competitions
    .map((competition) => ({ competition, ...rank(competition) }))
    .sort(
      (a, b) =>
        a.phase - b.phase ||
        // Two infinite times have no difference.
        (a.time === b.time ? 0 : a.time - b.time)
    )
    .map(({ competition }) => competition)
}

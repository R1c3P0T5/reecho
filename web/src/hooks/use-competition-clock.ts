import type { Competition } from "@/api"
import { phaseOf } from "@/competition-phase"
import { useNow } from "@/hooks/use-now"
import { formatCountdown } from "@/i18n/format-duration"
import { useLanguage, useText } from "@/i18n/language"

/** Tells the time until the start or the end, or the phase without such a time. */
export function useCompetitionClock(
  competition: Pick<Competition, "starts_at" | "ends_at">
) {
  const text = useText()
  const { language } = useLanguage()
  const now = useNow()
  const until = (time: string) =>
    formatCountdown(Date.parse(time) - now, language)

  const phase = phaseOf(competition, now)
  const { starts_at, ends_at } = competition
  if (phase === "upcoming" && starts_at) return text.startsIn(until(starts_at))
  if (phase === "running" && ends_at) return text.timeLeft(until(ends_at))
  return text.phase[phase]
}

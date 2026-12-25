import type { ListedCompetition } from "@/api"
import { solvedCount } from "@/competition-progress"
import { StateBar } from "@/components/state-bar"
import { StateIcon } from "@/components/state-label"
import { useLanguage, useText } from "@/i18n/language"

/** The state bar of a competition and its numbers. */
export function CompetitionProgress({
  competition,
}: {
  competition: ListedCompetition
}) {
  const text = useText()
  const { language } = useLanguage()
  const { states, points, to_review } = competition
  const { solved, total } = solvedCount(competition)
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 tabular-nums">
      <StateBar states={states} className="w-(--bar-width,14rem) max-w-full" />
      {/* Together, so that none of them is left alone on a line. */}
      <div className="flex basis-(--numbers-basis,auto) flex-wrap items-center gap-x-4 gap-y-1">
        <p>{text.solvedOf(solved, total)}</p>
        {points.total > 0 && (
          <p className="text-muted-foreground">
            {text.pointsOfTotal(
              points.solved.toLocaleString(language),
              points.total.toLocaleString(language)
            )}
          </p>
        )}
        {states.stuck > 0 && (
          <p className="flex items-center gap-1.5 font-medium text-stuck">
            <StateIcon state="stuck" />
            {text.stuckCount(states.stuck)}
          </p>
        )}
        {to_review > 0 && (
          <p className="flex items-center gap-1.5 font-medium text-review">
            <StateIcon state="review" />
            {text.awaitingReview(to_review)}
          </p>
        )}
      </div>
    </div>
  )
}

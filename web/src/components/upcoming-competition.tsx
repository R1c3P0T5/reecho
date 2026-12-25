import type { ListedCompetition } from "@/api"
import { competitionPath } from "@/competition-path"
import { solvedCount } from "@/competition-progress"
import { CompetitionTimes } from "@/components/competition-times"
import { NameLink } from "@/components/name-link"
import { UntrustedText } from "@/components/untrusted-text"
import { useCompetitionClock } from "@/hooks/use-competition-clock"
import { itemId } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

/** A competition that has not started, or has no start time. */
export function UpcomingCompetition({
  competition,
}: {
  competition: ListedCompetition
}) {
  const text = useText()
  const clock = useCompetitionClock(competition)
  const counted = solvedCount(competition)
  const hasTimes = competition.starts_at || competition.ends_at
  return (
    <li
      id={itemId("competition", competition.id)}
      tabIndex={-1}
      // The link of the name covers the row.
      className="relative py-2 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    >
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-4">
        <p className="wrap-anywhere mr-auto font-medium">
          <NameLink
            to={competitionPath(competition)}
            className="after:absolute after:inset-0"
          >
            <UntrustedText>{competition.name}</UntrustedText>
          </NameLink>
        </p>
        <p className="text-muted-foreground">
          {hasTimes ? <CompetitionTimes {...competition} /> : text.noTime}
        </p>
        {/* With only an end time, this tells that the start is unset. */}
        {hasTimes && <p>{clock}</p>}
        {/* A practice competition has no times and still has challenges. */}
        {competition.total > 0 && (
          <p className="text-muted-foreground tabular-nums">
            {text.solvedOf(counted.solved, counted.total)}
          </p>
        )}
      </div>
    </li>
  )
}

import { competitionLogoAddress, type ListedCompetition } from "@/api"
import { competitionPath } from "@/competition-path"
import { solvedCount } from "@/competition-progress"
import { CompetitionPeriod } from "@/components/competition-period"
import { CompetitionRow } from "@/components/competition-row"
import { Badge } from "@/components/ui/badge"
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
  const { id, logo, format, starts_at, ends_at } = competition
  return (
    <CompetitionRow
      id={itemId("competition", id)}
      tabIndex={-1}
      name={competition.name}
      link={{ to: competitionPath(competition) }}
      logo={logo ? competitionLogoAddress(id, logo) : undefined}
      schedule={<CompetitionPeriod starts_at={starts_at} ends_at={ends_at} />}
      details={
        <>
          {/* With only an end time, this tells that the start is unset. */}
          {(starts_at || ends_at) && <p>{clock}</p>}
          {/* A practice competition has no times and still has challenges. */}
          {competition.total > 0 && (
            <p className="tabular-nums">
              {text.solvedOf(counted.solved, counted.total)}
            </p>
          )}
        </>
      }
      tags={format && <Badge variant="secondary">{text.formats[format]}</Badge>}
      weight={competition.weight}
    />
  )
}

import type { Competition } from "@/api"
import { competitionPath } from "@/competition-path"
import { DateTime } from "@/components/date-time"
import { NameLink } from "@/components/name-link"
import { UntrustedText } from "@/components/untrusted-text"
import { useCompetitionClock } from "@/hooks/use-competition-clock"
import { itemId } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

export function RunningCompetition({
  competition,
}: {
  competition: Competition
}) {
  const text = useText()
  const clock = useCompetitionClock(competition)
  const { ends_at, solved, total } = competition
  return (
    <li
      id={itemId("competition", competition.id)}
      tabIndex={-1}
      // The link of the name covers the block.
      className="relative flex flex-col gap-2 rounded-lg bg-muted px-3 py-3 outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h3 className="wrap-anywhere font-semibold text-xl leading-7">
          <NameLink
            to={competitionPath(competition)}
            className="after:absolute after:inset-0"
          >
            <UntrustedText>{competition.name}</UntrustedText>
          </NameLink>
        </h3>
        {/* Without an end, the clock only repeats the title of the group. */}
        {ends_at && (
          <>
            <p>{clock}</p>
            <p className="text-muted-foreground">
              {text.ends} <DateTime>{ends_at}</DateTime>
            </p>
          </>
        )}
      </div>
      {total > 0 && (
        <p className="tabular-nums">{text.solvedOf(solved, total)}</p>
      )}
    </li>
  )
}

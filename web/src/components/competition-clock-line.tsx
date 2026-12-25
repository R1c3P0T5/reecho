import type { ListedCompetition } from "@/api"
import { ShortDateTime } from "@/components/short-date-time"
import { useCompetitionClock } from "@/hooks/use-competition-clock"
import { useText } from "@/i18n/language"

const longAgo = new Date(0).toISOString()

/** The time left and the end of a running competition. */
export function CompetitionClockLine({
  competition: { starts_at, ends_at },
}: {
  competition: ListedCompetition
}) {
  const text = useText()
  // One without a start that is worked on counts down to its end too.
  const clock = useCompetitionClock({
    starts_at: starts_at ?? longAgo,
    ends_at,
  })
  // With a start and no end, there is nothing to say.
  if (!ends_at) {
    return !starts_at && <p className="text-muted-foreground">{text.noTime}</p>
  }
  return (
    <>
      <p className="font-medium tabular-nums">{clock}</p>
      <p className="text-muted-foreground">
        {text.ends} <ShortDateTime>{ends_at}</ShortDateTime>
      </p>
    </>
  )
}

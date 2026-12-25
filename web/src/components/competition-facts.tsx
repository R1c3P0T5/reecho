import type { ReactNode } from "react"

import type { FullCompetition } from "@/api"
import { DateTime } from "@/components/date-time"
import { TitledSection } from "@/components/titled-section"
import { useCompetitionClock } from "@/hooks/use-competition-clock"
import { useText } from "@/i18n/language"

export const hasFacts = (competition: FullCompetition) =>
  [
    competition.starts_at,
    competition.ends_at,
    competition.format,
    competition.team_size,
    competition.weight,
  ].some((value) => value !== null && value !== "")

export function CompetitionFacts({
  competition,
}: {
  competition: FullCompetition
}) {
  const text = useText()
  const clock = useCompetitionClock(competition)
  const { starts_at, ends_at, format, team_size, weight } = competition
  return (
    <TitledSection title={text.scheduleAndFormat}>
      {(starts_at || ends_at) && <p className="pt-3 font-medium">{clock}</p>}
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1 pt-3">
        {starts_at && (
          <Fact name={text.starts}>
            <DateTime>{starts_at}</DateTime>
          </Fact>
        )}
        {ends_at && (
          <Fact name={text.ends}>
            <DateTime>{ends_at}</DateTime>
          </Fact>
        )}
        {format && <Fact name={text.format}>{text.formats[format]}</Fact>}
        {team_size !== null && (
          <Fact name={text.teamSize}>{text.atMostPeople(team_size)}</Fact>
        )}
        {weight !== null && <Fact name={text.weight}>{weight}</Fact>}
      </dl>
      {(starts_at || ends_at) && (
        <p className="pt-2 text-muted-foreground">
          {text.timeZone(Intl.DateTimeFormat().resolvedOptions().timeZone)}
        </p>
      )}
    </TitledSection>
  )
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{name}</dt>
      <dd className="tabular-nums">{children}</dd>
    </>
  )
}

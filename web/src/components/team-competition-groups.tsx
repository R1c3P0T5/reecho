import { useState } from "react"

import type { Competition, ListedCompetition, Membership } from "@/api"
import { orderCompetitions } from "@/competition-order"
import { phaseOf } from "@/competition-phase"
import { CompetitionGroup } from "@/components/competition-group"
import { DeletedCompetitions } from "@/components/deleted-competitions"
import { EndedCompetitions } from "@/components/ended-competitions"
import { RunningCompetition } from "@/components/running-competition"
import { UpcomingCompetition } from "@/components/upcoming-competition"
import { useNow } from "@/hooks/use-now"
import { useText } from "@/i18n/language"

type Props = {
  team: Membership
  competitions: ListedCompetition[]
  onChanged: () => Promise<void>
}

/** The competitions of a team by their phase. */
export function TeamCompetitionGroups({
  team,
  competitions,
  onChanged,
}: Props) {
  const text = useText()
  const now = useNow()
  const [restoredId, setRestoredId] = useState<string>()
  const ordered = orderCompetitions(competitions, now)
  const inPhase = (...phases: ReturnType<typeof phaseOf>[]) =>
    ordered.filter((competition) => phases.includes(phaseOf(competition, now)))
  const running = inPhase("running")
  const upcoming = inPhase("upcoming", "unscheduled")
  const ended = inPhase("over")

  async function showRestored(restored?: Competition) {
    await onChanged()
    setRestoredId(restored?.id)
  }

  return (
    <>
      {competitions.length === 0 && (
        <p className="text-muted-foreground">{text.noCompetitions}</p>
      )}
      {running.length > 0 && (
        <CompetitionGroup title={text.phase.running} count={running.length}>
          <ul className="flex flex-col gap-2 *:rounded-lg *:bg-muted *:p-3 *:hover:bg-secondary">
            {running.map((competition) => (
              <RunningCompetition
                key={competition.id}
                competition={competition}
              />
            ))}
          </ul>
        </CompetitionGroup>
      )}
      {upcoming.length > 0 && (
        <CompetitionGroup title={text.upcoming} count={upcoming.length}>
          <ul className="divide-y border-y">
            {upcoming.map((competition) => (
              <UpcomingCompetition
                key={competition.id}
                competition={competition}
              />
            ))}
          </ul>
        </CompetitionGroup>
      )}
      {ended.length > 0 && (
        <CompetitionGroup title={text.phase.over} count={ended.length}>
          <EndedCompetitions competitions={ended} restoredId={restoredId} />
        </CompetitionGroup>
      )}
      {team.role === "captain" && (
        <DeletedCompetitions
          teamId={team.id}
          competitions={competitions}
          heading="h2"
          onRestored={showRestored}
        />
      )}
    </>
  )
}

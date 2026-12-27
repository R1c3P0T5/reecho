import { useState } from "react"

import type {
  Competition,
  ListedCompetition,
  Membership,
  TeamClaim,
} from "@/api"
import { orderCompetitions } from "@/competition-order"
import { isRunning, phaseOf } from "@/competition-phase"
import { CompetitionGroup } from "@/components/competition-group"
import {
  CompetitionRowList,
  WeightColumnTitle,
} from "@/components/competition-row"
import { DeletedCompetitions } from "@/components/deleted-competitions"
import { EndedCompetitions } from "@/components/ended-competitions"
import { RunningCompetition } from "@/components/running-competition"
import { RunningCompetitionList } from "@/components/running-competition-list"
import { UpcomingCompetition } from "@/components/upcoming-competition"
import { useNow } from "@/hooks/use-now"
import { useText } from "@/i18n/language"
import { unexpired } from "@/team-claims"

type Props = {
  team: Membership
  competitions: ListedCompetition[]
  /** Those of the team, none while unknown. */
  claims: TeamClaim[]
  onChanged: () => Promise<void>
}

/** The competitions of a team by their phase. */
export function TeamCompetitionGroups({
  team,
  competitions,
  claims,
  onChanged,
}: Props) {
  const text = useText()
  const now = useNow()
  const [restoredId, setRestoredId] = useState<string>()
  const ordered = orderCompetitions(competitions, now)
  const active = unexpired(claims, now)
  const running = ordered.filter((each) => isRunning(each, active, now))
  const ended = ordered.filter((each) => phaseOf(each, now) === "over")
  const upcoming = ordered.filter(
    (each) => !running.includes(each) && !ended.includes(each)
  )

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
          <RunningCompetitionList>
            {running.map((competition) => (
              <RunningCompetition
                key={competition.id}
                competition={competition}
              />
            ))}
          </RunningCompetitionList>
        </CompetitionGroup>
      )}
      {upcoming.length > 0 && (
        <CompetitionGroup
          title={text.upcoming}
          count={upcoming.length}
          columnTitle={
            upcoming.some(({ weight }) => weight !== null) && (
              <WeightColumnTitle />
            )
          }
        >
          <CompetitionRowList>
            {upcoming.map((competition) => (
              <UpcomingCompetition
                key={competition.id}
                competition={competition}
              />
            ))}
          </CompetitionRowList>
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
          onRestored={showRestored}
        />
      )}
    </>
  )
}

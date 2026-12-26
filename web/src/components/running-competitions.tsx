import type { ListedCompetition, Membership, TeamClaim } from "@/api"
import { CompetitionGroup } from "@/components/competition-group"
import { CompetitionWorkers } from "@/components/competition-workers"
import { RunningCompetition } from "@/components/running-competition"
import { RunningCompetitionList } from "@/components/running-competition-list"
import { useText } from "@/i18n/language"

type Props = {
  competitions: ListedCompetition[]
  teams: Membership[]
  /** Unset while the claims of the team are unknown. */
  claimsOf: (teamId: string) => TeamClaim[] | undefined
}

/** The running competitions of every team, the one that ends first first. */
export function RunningCompetitions({ competitions, teams, claimsOf }: Props) {
  const text = useText()
  return (
    <CompetitionGroup title={text.phase.running} count={competitions.length}>
      <RunningCompetitionList count={competitions.length}>
        {competitions.map((competition) => {
          const claims = claimsOf(competition.team)
          return (
            <RunningCompetition
              key={competition.id}
              competition={competition}
              teamName={
                teams.length > 1
                  ? teams.find(({ id }) => id === competition.team)?.name
                  : undefined
              }
            >
              <CompetitionWorkers competition={competition} claims={claims} />
            </RunningCompetition>
          )
        })}
      </RunningCompetitionList>
    </CompetitionGroup>
  )
}

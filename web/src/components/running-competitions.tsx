import type { ListedCompetition, Membership, TeamClaim } from "@/api"
import { CompetitionGroup } from "@/components/competition-group"
import { CompetitionWorkers } from "@/components/competition-workers"
import { RunningCompetition } from "@/components/running-competition"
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
      <ul
        // With three or more, those after the first take less room.
        data-crowded={competitions.length >= 3 || undefined}
        className="divide-y border-y [--bar-width:100%] [--numbers-basis:100%] [--title-width:100%] *:py-4 data-crowded:[&>li+li]:[--bar-width:20rem] data-crowded:[&>li+li_h3]:text-base"
      >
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
      </ul>
    </CompetitionGroup>
  )
}

import { getCompetitions, isGone, type Membership } from "@/api"
import { NewCompetition } from "@/components/new-competition"
import { PageHeading } from "@/components/page-heading"
import { RecentActivity } from "@/components/recent-activity"
import { TeamCompetitionGroups } from "@/components/team-competition-groups"
import { WhenLoaded } from "@/components/when-loaded"
import { itemId } from "@/hooks/use-item-to-focus"
import { useLoaded } from "@/hooks/use-loaded"
import { useTeamEvents } from "@/hooks/use-team-events"

const competitionEvents = [
  "competition_changed",
  // These change the number of solved challenges.
  "challenge_added",
  "challenge_moved",
  "challenge_deleted",
  "challenges_imported",
] as const

export function TeamOverview({ team }: { team: Membership }) {
  const { loaded, reload, refresh, retry } = useLoaded(getCompetitions, team.id)
  useTeamEvents(team.id, competitionEvents, refresh)

  // The user has just left the team, which the next answer about the user tells.
  if (loaded.state === "failed" && isGone(loaded.failure)) return null

  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <PageHeading id={itemId("team", team.id)}>{team.name}</PageHeading>
        <NewCompetition teamId={team.id} variant="outline" onCreated={reload} />
      </div>
      <div className="page-split">
        <WhenLoaded
          loaded={loaded}
          onRetry={retry}
          className="flex min-w-0 flex-col gap-8"
        >
          {(competitions) => (
            <TeamCompetitionGroups
              team={team}
              competitions={competitions}
              onChanged={reload}
            />
          )}
        </WhenLoaded>
        <RecentActivity team={team} />
      </div>
    </>
  )
}

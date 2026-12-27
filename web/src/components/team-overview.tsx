import { PlusIcon } from "lucide-react"
import { useEffect } from "react"
import { useLocation, useNavigate } from "react-router"

import { getCompetitions, isGone, type Membership, type TeamClaim } from "@/api"
import { competitionProgressEvents } from "@/competition-events"
import { ButtonLink } from "@/components/button-link"
import { MembersNow } from "@/components/members-now"
import { PageHeading } from "@/components/page-heading"
import { RecentActivity } from "@/components/recent-activity"
import { TeamCompetitionGroups } from "@/components/team-competition-groups"
import { WhenLoaded } from "@/components/when-loaded"
import { itemId } from "@/hooks/use-item-to-focus"
import { useLoaded } from "@/hooks/use-loaded"
import { useTeamClaims } from "@/hooks/use-team-claims"
import { useTeamEvents } from "@/hooks/use-team-events"
import { useText } from "@/i18n/language"
import { newCompetitionPath } from "@/team-handle"

const noClaims: TeamClaim[] = []

export function TeamOverview({ team }: { team: Membership }) {
  const text = useText()
  const { loaded, reload, refresh, retry } = useLoaded(getCompetitions, team.id)
  useTeamEvents(team.id, competitionProgressEvents, refresh)
  const claims = useTeamClaims(team.id)
  const active =
    claims.loaded.state === "loaded" ? claims.loaded.value : noClaims

  // The competition that the user has just created.
  const created: string | undefined = useLocation().state?.created
  const navigate = useNavigate()
  useEffect(() => {
    if (created && loaded.state === "loaded") {
      document.getElementById(created)?.focus()
      // The history entry keeps its state, so a reload or Back would focus again.
      navigate(".", { replace: true, state: null })
    }
  }, [created, loaded.state, navigate])

  // The user has just left the team, which the next answer about the user tells.
  if (loaded.state === "failed" && isGone(loaded.failure)) return null

  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <PageHeading id={itemId("team", team.id)}>{team.name}</PageHeading>
        <ButtonLink to={newCompetitionPath(team.handle)} size="default">
          <PlusIcon data-icon="inline-start" />
          {text.newCompetition}
        </ButtonLink>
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
              claims={active}
              onChanged={reload}
            />
          )}
        </WhenLoaded>
        <div className="flex min-w-0 flex-col gap-8">
          <MembersNow
            team={team}
            claims={claims.loaded}
            onRetryClaims={claims.retry}
          />
          <RecentActivity team={team} />
        </div>
      </div>
    </>
  )
}

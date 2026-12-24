import { Link, useParams } from "react-router"

import type { Membership } from "@/api"
import { PageHeading } from "@/components/page-heading"
import { PageNotFound } from "@/components/page-not-found"
import { TeamEventLog } from "@/components/team-event-log"
import { UntrustedText } from "@/components/untrusted-text"
import { WhenLoaded } from "@/components/when-loaded"
import { useLoaded } from "@/hooks/use-loaded"
import { useTeamByHandle } from "@/hooks/use-team-by-handle"
import { useText } from "@/i18n/language"
import { loadTeamActivity } from "@/team-activity"
import { teamActivityPath, teamSettingsPath } from "@/team-handle"

export function TeamActivityPage({ teams }: { teams: Membership[] }) {
  const { handle = "" } = useParams()
  const team = useTeamByHandle(teams, handle, teamActivityPath)
  if (!team) return <PageNotFound />
  return <TeamActivity key={team.id} team={team} />
}

function TeamActivity({ team }: { team: Membership }) {
  const text = useText()
  const { loaded, retry } = useLoaded(loadTeamActivity, team.id)
  return (
    <div className="page-main">
      <div className="flex flex-col gap-1">
        <PageHeading>{text.teamActivity.title}</PageHeading>
        <p className="wrap-anywhere text-pretty text-muted-foreground">
          <Link
            to={teamSettingsPath(team.handle)}
            className="rounded-sm underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <UntrustedText>{team.name}</UntrustedText>
          </Link>
        </p>
        <p className="text-pretty text-muted-foreground">
          {text.teamActivity.detail}
        </p>
      </div>
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {(activity) => <TeamEventLog teamId={team.id} activity={activity} />}
      </WhenLoaded>
    </div>
  )
}

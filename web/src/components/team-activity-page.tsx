import type { Membership } from "@/api"
import { TeamEventLog } from "@/components/team-event-log"
import { TeamPageHeading } from "@/components/team-page-heading"
import { WhenLoaded } from "@/components/when-loaded"
import { useLoaded } from "@/hooks/use-loaded"
import { useText } from "@/i18n/language"
import { loadTeamActivity } from "@/team-activity"

export function TeamActivityPage({ team }: { team: Membership }) {
  const text = useText()
  const { loaded, retry } = useLoaded(loadTeamActivity, team.id)
  return (
    <div className="page-main">
      <div className="flex flex-col gap-1">
        <TeamPageHeading title={text.teamActivity.title} team={team} />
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

import type { Membership } from "@/api"
import { FullPageLink } from "@/components/full-page-link"
import { RecentEvents } from "@/components/recent-events"
import { TitledSection } from "@/components/titled-section"
import { WhenLoaded } from "@/components/when-loaded"
import { useLoaded } from "@/hooks/use-loaded"
import { useText } from "@/i18n/language"
import { loadTeamActivity } from "@/team-activity"
import { teamActivityPath } from "@/team-handle"

export function RecentActivity({ team }: { team: Membership }) {
  const text = useText()
  const { loaded, retry } = useLoaded(loadTeamActivity, team.id)
  return (
    <TitledSection title={text.recentActivity}>
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {(activity) => <RecentEvents teamId={team.id} activity={activity} />}
      </WhenLoaded>
      <FullPageLink
        to={teamActivityPath(team.handle)}
        label={text.allActivity}
      />
    </TitledSection>
  )
}

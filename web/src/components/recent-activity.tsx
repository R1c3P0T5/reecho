import { Link } from "react-router"

import type { Membership } from "@/api"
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
      <Link
        to={teamActivityPath(team.handle)}
        className="mt-2 inline-block rounded-sm text-muted-foreground underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring max-md:py-2"
      >
        {text.allActivity}
      </Link>
    </TitledSection>
  )
}

import type { ReactNode } from "react"

import { getTeam } from "@/api"
import { MemberDirectory } from "@/components/member-directory"
import { WhenLoaded } from "@/components/when-loaded"
import { useLastLoaded } from "@/hooks/use-last-loaded"
import { useLoaded } from "@/hooks/use-loaded"
import { useTeamEvents } from "@/hooks/use-team-events"

const memberEvents = ["member_changed"] as const

type Props = { teamId: string; children: ReactNode }

/** Shows its content once the members are known. */
export function MembersLoader({ teamId, children }: Props) {
  const { loaded, retry, refresh } = useLoaded(getTeam, teamId)
  useTeamEvents(teamId, memberEvents, refresh)
  // Someone who was removed can still be typing on the page.
  const shown = useLastLoaded(loaded)
  return (
    <WhenLoaded loaded={shown} onRetry={retry}>
      {(team) => <MemberDirectory team={team}>{children}</MemberDirectory>}
    </WhenLoaded>
  )
}

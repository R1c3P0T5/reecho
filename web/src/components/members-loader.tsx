import { type ReactNode, useMemo } from "react"

import { getTeam, type Team } from "@/api"
import { WhenLoaded } from "@/components/when-loaded"
import { useLastLoaded } from "@/hooks/use-last-loaded"
import { useLoaded } from "@/hooks/use-loaded"
import { MemberNames } from "@/hooks/use-member-names"
import { useTeamEvents } from "@/hooks/use-team-events"

const memberEvents = ["member_changed"] as const

type Props = { teamId: string; children: ReactNode }

/** Shows its content once the names of the members are known. */
export function MembersLoader({ teamId, children }: Props) {
  const { loaded, retry, refresh } = useLoaded(getTeam, teamId)
  useTeamEvents(teamId, memberEvents, refresh)
  // Someone who was removed can still be typing on the page.
  const shown = useLastLoaded(loaded)
  return (
    <WhenLoaded loaded={shown} onRetry={retry}>
      {(team) => <WithMemberNames team={team}>{children}</WithMemberNames>}
    </WhenLoaded>
  )
}

function WithMemberNames({
  team,
  children,
}: {
  team: Team
  children: ReactNode
}) {
  const names = useMemo(
    () => new Map(team.members.map(({ id, name }) => [id, name])),
    [team]
  )
  return <MemberNames value={names}>{children}</MemberNames>
}

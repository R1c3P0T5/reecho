import { type ReactNode, useMemo } from "react"

import { getTeam, type Team } from "@/api"
import { WhenLoaded } from "@/components/when-loaded"
import { useLoaded } from "@/hooks/use-loaded"
import { MemberNames } from "@/hooks/use-member-names"

type Props = { teamId: string; children: ReactNode }

/** Shows its content once the names of the members are known. */
export function MembersLoader({ teamId, children }: Props) {
  const { loaded, retry } = useLoaded(getTeam, teamId)
  return (
    <WhenLoaded loaded={loaded} onRetry={retry}>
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

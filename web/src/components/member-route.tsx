import { useParams } from "react-router"

import type { Membership } from "@/api"
import { MemberPage } from "@/components/member-page"
import { TeamRoute } from "@/components/team-route"
import { teamMemberPath } from "@/team-handle"

/** Gives a member page the team and the name that its URL has. */
export function MemberRoute({ teams }: { teams: Membership[] }) {
  const { name = "" } = useParams()
  return (
    <TeamRoute teams={teams} pathOf={(handle) => teamMemberPath(handle, name)}>
      {(team) => <MemberPage team={team} name={name} />}
    </TeamRoute>
  )
}

import { useParams } from "react-router"

import type { User } from "@/api"
import { MemberPage } from "@/components/member-page"
import { TeamRoute } from "@/components/team-route"
import { teamMemberPath } from "@/team-handle"

type Props = { user: User; onAccountChanged: (user: User) => void }

/** Gives a member page the team and the name that its URL has. */
export function MemberRoute({ user, onAccountChanged }: Props) {
  const { name = "" } = useParams()
  return (
    <TeamRoute
      teams={user.teams}
      pathOf={(handle) => teamMemberPath(handle, name)}
    >
      {(team) => (
        <MemberPage
          team={team}
          name={name}
          userId={user.id}
          onAccountChanged={onAccountChanged}
        />
      )}
    </TeamRoute>
  )
}

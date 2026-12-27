import { type ReactNode, useMemo } from "react"

import type { Team } from "@/api"
import { MemberNames } from "@/hooks/use-member-names"
import { MemberRoles } from "@/hooks/use-member-roles"
import { MemberTeam } from "@/hooks/use-member-team"
import { MembersById } from "@/hooks/use-members-by-id"

/** Without a team, no member is known. */
type Props = { team?: Team; children: ReactNode }

/** Makes the members of a team known to what it holds, such as their cards. */
export function MemberDirectory({ team, children }: Props) {
  const names = useMemo(
    () => new Map(team?.members.map(({ id, name }) => [id, name])),
    [team]
  )
  const roles = useMemo(
    () => new Map(team?.members.map(({ id, role }) => [id, role])),
    [team]
  )
  const members = useMemo(
    () => new Map(team?.members.map((member) => [member.id, member])),
    [team]
  )
  return (
    <MemberTeam value={team?.id ?? ""}>
      <MemberNames value={names}>
        <MemberRoles value={roles}>
          <MembersById value={members}>{children}</MembersById>
        </MemberRoles>
      </MemberNames>
    </MemberTeam>
  )
}

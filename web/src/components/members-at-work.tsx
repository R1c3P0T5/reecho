import type { Team, TeamClaim } from "@/api"
import { IdleMembers } from "@/components/idle-members"
import { MemberAtWork } from "@/components/member-at-work"
import { useNow } from "@/hooks/use-now"
import { unexpired } from "@/team-claims"
import { teamMemberPath } from "@/team-handle"

type Props = {
  handle: string
  members: Team["members"]
  claims: TeamClaim[]
}

/** The members with claims, then the names of the others. */
export function MembersAtWork({ handle, members, claims }: Props) {
  const active = unexpired(claims, useNow())
  const all = members.map((member) => ({
    member,
    claims: active.filter(({ actor }) => actor.user.id === member.id),
  }))
  const working = all.filter(({ claims }) => claims.length > 0)
  const others = all.filter(({ claims }) => claims.length === 0)
  return (
    <>
      {working.length > 0 && (
        <ul className="divide-y border-b">
          {working.map(({ member, claims }) => (
            <MemberAtWork
              key={member.id}
              member={member}
              claims={claims}
              page={teamMemberPath(handle, member.name)}
            />
          ))}
        </ul>
      )}
      {others.length > 0 && (
        <IdleMembers
          handle={handle}
          members={others.map(({ member }) => member)}
        />
      )}
    </>
  )
}

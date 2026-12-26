import { getTeam, type Member, type Membership } from "@/api"
import { MemberProfile } from "@/components/member-profile"
import { PageNotFound } from "@/components/page-not-found"
import { WhenPageLoaded } from "@/components/when-page-loaded"
import { useLoaded } from "@/hooks/use-loaded"
import { useMemberByName } from "@/hooks/use-member-by-name"
import { useTeamEvents } from "@/hooks/use-team-events"

const memberEvents = ["member_changed"] as const

type Props = { team: Membership; name: string }

export function MemberPage({ team, name }: Props) {
  const { loaded, refresh, retry } = useLoaded(getTeam, team.id)
  useTeamEvents(team.id, memberEvents, refresh)
  return (
    <WhenPageLoaded loaded={loaded} onRetry={retry}>
      {({ members }) => (
        <NamedMember team={team} members={members} name={name} />
      )}
    </WhenPageLoaded>
  )
}

function NamedMember({ team, members, name }: Props & { members: Member[] }) {
  const member = useMemberByName(members, team.handle, name)
  if (!member) return <PageNotFound />
  // Nothing of one member may stay for the next.
  return <MemberProfile key={member.id} team={team} member={member} />
}

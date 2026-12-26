import { getTeam, type Member, type Membership, type User } from "@/api"
import { MemberProfile } from "@/components/member-profile"
import { PageNotFound } from "@/components/page-not-found"
import { WhenPageLoaded } from "@/components/when-page-loaded"
import { useLoaded } from "@/hooks/use-loaded"
import { useMemberByName } from "@/hooks/use-member-by-name"
import { useTeamEvents } from "@/hooks/use-team-events"

const memberEvents = ["member_changed"] as const

type Props = {
  team: Membership
  name: string
  userId: string
  onAccountChanged: (user: User) => void
}

export function MemberPage({ team, name, userId, onAccountChanged }: Props) {
  const { loaded, reload, refresh, retry } = useLoaded(getTeam, team.id)
  useTeamEvents(team.id, memberEvents, refresh)
  return (
    <WhenPageLoaded loaded={loaded} onRetry={retry}>
      {({ members }) => (
        <NamedMember
          team={team}
          members={members}
          name={name}
          userId={userId}
          onOwnSaved={async (user) => {
            onAccountChanged(user)
            await reload()
          }}
        />
      )}
    </WhenPageLoaded>
  )
}

type NamedProps = {
  team: Membership
  members: Member[]
  name: string
  userId: string
  onOwnSaved: (user: User) => Promise<void>
}

function NamedMember({ team, members, name, userId, onOwnSaved }: NamedProps) {
  const member = useMemberByName(members, team.handle, name)
  if (!member) return <PageNotFound />
  // Nothing of one member may stay for the next.
  return (
    <MemberProfile
      key={member.id}
      team={team}
      member={member}
      onOwnSaved={member.id === userId ? onOwnSaved : undefined}
    />
  )
}

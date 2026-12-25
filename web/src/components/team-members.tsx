import { useEffect } from "react"

import { getTeam, type Membership } from "@/api"
import { MemberItem } from "@/components/member-item"
import { WhenLoaded } from "@/components/when-loaded"
import { useLoaded } from "@/hooks/use-loaded"
import { useTeamEvents } from "@/hooks/use-team-events"
import { useText } from "@/i18n/language"

const memberEvents = ["member_changed"] as const

type Props = {
  team: Membership
  userId: string
  onOwnRoleChanged: () => Promise<void>
}

export function TeamMembers({ team, userId, onOwnRoleChanged }: Props) {
  const text = useText()
  const { loaded, reload, refresh, retry } = useLoaded(getTeam, team.id)
  useTeamEvents(team.id, memberEvents, refresh)
  const ownRole =
    loaded.state === "loaded"
      ? loaded.value.members.find(({ id }) => id === userId)?.role
      : undefined

  useEffect(() => {
    if (ownRole && ownRole !== team.role) onOwnRoleChanged()
  }, [ownRole, team.role, onOwnRoleChanged])

  return (
    <WhenLoaded loaded={loaded} onRetry={retry} className="flex flex-col gap-2">
      {({ members }) => (
        <>
          <ul className="divide-y border-y">
            {members.map((member) => (
              <MemberItem
                key={member.id}
                member={member}
                team={team}
                isYou={member.id === userId}
                onChanged={reload}
              />
            ))}
          </ul>
          {team.role === "captain" && (
            <p className="text-pretty text-muted-foreground">
              {text.forgottenPassword}
            </p>
          )}
        </>
      )}
    </WhenLoaded>
  )
}

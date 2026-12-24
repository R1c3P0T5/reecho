import { useEffect } from "react"

import { getTeam, type Membership } from "@/api"
import { MemberItem } from "@/components/member-item"
import { WhenLoaded } from "@/components/when-loaded"
import { membersHeadingId } from "@/hooks/use-item-to-focus"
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
    <section
      aria-labelledby={membersHeadingId}
      className="flex max-w-list flex-col gap-2 xl:max-w-none"
    >
      <div className="section-header">
        <h2
          id={membersHeadingId}
          tabIndex={-1}
          className="font-medium outline-none"
        >
          {text.members}
        </h2>
      </div>
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {({ members }) => (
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
        )}
      </WhenLoaded>
    </section>
  )
}

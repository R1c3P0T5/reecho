import { useNavigate } from "react-router"

import type { Membership, User } from "@/api"
import { LeaveTeam } from "@/components/leave-team"
import { TeamInvites } from "@/components/team-invites"
import { TeamMembers } from "@/components/team-members"
import { TeamPageHeading } from "@/components/team-page-heading"
import { membersHeadingId } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = {
  team: Membership
  user: User
  onTeamsChanged: () => Promise<void>
}

export function TeamMembersPage({ team, user, onTeamsChanged }: Props) {
  const text = useText()
  const navigate = useNavigate()
  const isCaptain = team.role === "captain"

  async function forgetTeam() {
    // Without the team, this page would not exist.
    await navigate("/", { replace: true })
    await onTeamsChanged()
  }

  return (
    <>
      <TeamPageHeading id={membersHeadingId} title={text.members} team={team} />
      <div className={isCaptain ? "page-split" : "page-main"}>
        <div className="flex max-w-list flex-col gap-8 xl:max-w-none">
          <TeamMembers
            // The list has the names of the time when it was loaded.
            key={user.name}
            team={team}
            userId={user.id}
            onOwnRoleChanged={onTeamsChanged}
          />
          <LeaveTeam team={team} userId={user.id} onLeft={forgetTeam} />
        </div>
        {isCaptain && <TeamInvites teamId={team.id} />}
      </div>
    </>
  )
}

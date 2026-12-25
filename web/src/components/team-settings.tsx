import { Fragment } from "react"
import { useNavigate, useParams } from "react-router"

import type { User } from "@/api"
import { DeleteTeam } from "@/components/delete-team"
import { LeaveTeam } from "@/components/leave-team"
import { PageNotFound } from "@/components/page-not-found"
import { TeamApiTokens } from "@/components/team-api-tokens"
import { TeamClaimTime } from "@/components/team-claim-time"
import { TeamInformation } from "@/components/team-information"
import { TeamInvites } from "@/components/team-invites"
import { TeamMembers } from "@/components/team-members"
import { useTeamByHandle } from "@/hooks/use-team-by-handle"
import { teamSettingsPath } from "@/team-handle"

type Props = { user: User; onTeamsChanged: () => Promise<void> }

export function TeamSettings({ user, onTeamsChanged }: Props) {
  const { handle = "" } = useParams()
  const navigate = useNavigate()
  const team = useTeamByHandle(user.teams, handle, teamSettingsPath)
  if (!team) return <PageNotFound />
  const isCaptain = team.role === "captain"

  async function forgetTeam() {
    // Without the team, this page would not exist.
    await navigate("/", { replace: true })
    await onTeamsChanged()
  }

  async function showDeletion() {
    await navigate("/", { replace: true, state: { deletedTeam: team?.id } })
    await onTeamsChanged()
  }

  async function showEditedTeam(newHandle: string) {
    if (newHandle !== handle) {
      await navigate(teamSettingsPath(newHandle), {
        replace: true,
        state: { editedTeamId: team?.id },
      })
    }
    await onTeamsChanged()
  }

  return (
    <Fragment key={team.id}>
      <TeamInformation team={team} onEdited={showEditedTeam} />
      <div
        className={
          isCaptain ? "page-split xl:grid-rows-[auto_1fr]" : "page-main"
        }
      >
        <TeamMembers
          // The list has the names of the time when it was loaded.
          key={user.name}
          team={team}
          userId={user.id}
          onOwnRoleChanged={onTeamsChanged}
        />
        {isCaptain && (
          <div className="flex flex-col gap-8 xl:col-start-2 xl:row-span-2 xl:row-start-1">
            <TeamInvites teamId={team.id} />
            <TeamApiTokens teamId={team.id} />
            <TeamClaimTime teamId={team.id} />
          </div>
        )}
        <div className="flex flex-wrap items-start gap-2">
          <LeaveTeam team={team} userId={user.id} onLeft={forgetTeam} />
          {isCaptain && <DeleteTeam team={team} onDeleted={showDeletion} />}
        </div>
      </div>
    </Fragment>
  )
}

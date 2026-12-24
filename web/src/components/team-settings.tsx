import { Fragment } from "react"
import { useLocation, useNavigate, useParams } from "react-router"

import type { User } from "@/api"
import { EditTeam } from "@/components/edit-team"
import { LeaveTeam } from "@/components/leave-team"
import { PageHeading } from "@/components/page-heading"
import { PageNotFound } from "@/components/page-not-found"
import { TeamInvites } from "@/components/team-invites"
import { TeamMembers } from "@/components/team-members"
import { useText } from "@/i18n/language"
import { isSameHandle, teamSettingsPath } from "@/team-handle"

type Props = { user: User; onTeamsChanged: () => Promise<void> }

export function TeamSettings({ user, onTeamsChanged }: Props) {
  const text = useText()
  const { handle = "" } = useParams()
  const navigate = useNavigate()
  const { state } = useLocation()
  // Right after an edit, the teams known here still have the old handle.
  const team =
    user.teams.find((team) => isSameHandle(team.handle, handle)) ??
    user.teams.find((team) => team.id === state?.editedTeamId)
  if (!team) return <PageNotFound />

  async function forgetTeam() {
    navigate("/", { replace: true })
    await onTeamsChanged()
  }

  async function showEditedTeam(newHandle: string) {
    if (newHandle !== handle) {
      navigate(teamSettingsPath(newHandle), {
        replace: true,
        state: { editedTeamId: team?.id },
      })
    }
    await onTeamsChanged()
  }

  return (
    <Fragment key={team.id}>
      <div className="flex max-w-160 items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <PageHeading>{team.name}</PageHeading>
          <p className="text-muted-foreground">{text.teamSettings}</p>
        </div>
        {team.role === "captain" && (
          <EditTeam team={team} onEdited={showEditedTeam} />
        )}
      </div>
      <TeamMembers
        team={team}
        userId={user.id}
        onOwnRoleChanged={onTeamsChanged}
      />
      {team.role === "captain" && <TeamInvites teamId={team.id} />}
      <LeaveTeam team={team} userId={user.id} onLeft={forgetTeam} />
    </Fragment>
  )
}

import { cn } from "cn"
import { Fragment } from "react"
import { Link, useNavigate, useParams } from "react-router"

import type { User } from "@/api"
import { EditTeam } from "@/components/edit-team"
import { LeaveTeam } from "@/components/leave-team"
import { PageHeading } from "@/components/page-heading"
import { PageNotFound } from "@/components/page-not-found"
import { TeamAgents } from "@/components/team-agents"
import { TeamInvites } from "@/components/team-invites"
import { TeamMembers } from "@/components/team-members"
import { buttonVariants } from "@/components/ui/button"
import { useTeamByHandle } from "@/hooks/use-team-by-handle"
import { useText } from "@/i18n/language"
import { teamActivityPath, teamSettingsPath } from "@/team-handle"

type Props = { user: User; onTeamsChanged: () => Promise<void> }

export function TeamSettings({ user, onTeamsChanged }: Props) {
  const text = useText()
  const { handle = "" } = useParams()
  const navigate = useNavigate()
  const team = useTeamByHandle(user.teams, handle, teamSettingsPath)
  if (!team) return <PageNotFound />
  const isCaptain = team.role === "captain"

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
      <div className="flex max-w-list items-start justify-between gap-4 xl:max-w-none">
        <div className="flex min-w-0 flex-col gap-1">
          <PageHeading>{team.name}</PageHeading>
          <p className="text-muted-foreground">{text.teamSettings}</p>
        </div>
        <div className="flex gap-2 max-sm:flex-col">
          <Link
            to={teamActivityPath(team.handle)}
            className={cn(
              buttonVariants({ variant: "outline", size: "lg" }),
              "border-input max-md:min-h-10"
            )}
          >
            {text.teamActivity.link}
          </Link>
          {isCaptain && <EditTeam team={team} onEdited={showEditedTeam} />}
        </div>
      </div>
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
            <TeamAgents teamId={team.id} />
          </div>
        )}
        <LeaveTeam team={team} userId={user.id} onLeft={forgetTeam} />
      </div>
    </Fragment>
  )
}

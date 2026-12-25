import { useNavigate } from "react-router"

import type { Membership } from "@/api"
import { DeleteTeam } from "@/components/delete-team"
import { SettingsSection } from "@/components/settings-section"
import { TeamClaimTime } from "@/components/team-claim-time"
import { TeamNameSettings } from "@/components/team-name-settings"
import { TeamPageHeading } from "@/components/team-page-heading"
import { useText } from "@/i18n/language"
import { teamSettingsPath } from "@/team-handle"

type Props = { team: Membership; onTeamsChanged: () => Promise<void> }

export function TeamSettingsPage({ team, onTeamsChanged }: Props) {
  const text = useText()
  const navigate = useNavigate()

  async function showDeletion() {
    await navigate("/", { replace: true, state: { deletedTeam: team.id } })
    await onTeamsChanged()
  }

  async function showEditedTeam(handle: string) {
    if (handle !== team.handle) {
      await navigate(teamSettingsPath(handle), {
        replace: true,
        state: { editedTeamId: team.id },
      })
    }
    await onTeamsChanged()
  }

  return (
    <div className="page-main">
      <TeamPageHeading title={text.teamSettings} team={team} />
      <div className="flex max-w-list flex-col gap-8">
        <TeamNameSettings team={team} onEdited={showEditedTeam} />
        <TeamClaimTime teamId={team.id} />
        <SettingsSection title={text.deleteTeam.action}>
          <p className="text-pretty text-muted-foreground">
            {text.deleteTeam.effect}
          </p>
          <DeleteTeam team={team} onDeleted={showDeletion} />
        </SettingsSection>
      </div>
    </div>
  )
}

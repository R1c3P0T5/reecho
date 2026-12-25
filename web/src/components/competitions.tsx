import { PlusIcon } from "lucide-react"
import { useState } from "react"

import type { Membership } from "@/api"
import { DeletedTeams } from "@/components/deleted-teams"
import { NewTeam } from "@/components/new-team"
import { NoTeam } from "@/components/no-team"
import { PageHeading } from "@/components/page-heading"
import { TeamCompetitions } from "@/components/team-competitions"
import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"

type Props = { teams: Membership[]; onTeamsChanged: () => Promise<void> }

export function Competitions({ teams, onTeamsChanged }: Props) {
  const text = useText()
  const [creatingTeam, setCreatingTeam] = useState(false)
  const createTeam = () => setCreatingTeam(true)

  return (
    <>
      <div className="flex max-w-table items-start justify-between gap-4 xl:max-w-none">
        <PageHeading>{text.competitions}</PageHeading>
        {teams.length > 0 && (
          <Button
            variant="outline"
            className="border-input"
            onClick={createTeam}
          >
            <PlusIcon data-icon="inline-start" />
            {text.newTeam}
          </Button>
        )}
      </div>
      {teams.length === 0 && <NoTeam onCreateTeam={createTeam} />}
      {teams.map((team) => (
        <TeamCompetitions key={team.id} team={team} />
      ))}
      <DeletedTeams teams={teams} onRestored={onTeamsChanged} />
      <NewTeam
        open={creatingTeam}
        onOpenChange={setCreatingTeam}
        onCreated={onTeamsChanged}
      />
    </>
  )
}

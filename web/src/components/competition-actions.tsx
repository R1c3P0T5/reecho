import { useState } from "react"

import type { Competition, Membership } from "@/api"
import { ActionsMenu } from "@/components/actions-menu"
import { DeleteCompetition } from "@/components/delete-competition"
import { EditCompetition } from "@/components/edit-competition"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { useText } from "@/i18n/language"

type Props = {
  competition: Competition
  team: Membership
  onChanged: () => Promise<void>
}

export function CompetitionActions({ competition, team, onChanged }: Props) {
  const text = useText()
  const [editing, setEditing] = useState(false)
  // A reload under the open dialog must not give old text the new version.
  const [original, setOriginal] = useState(competition)
  const [deleting, setDeleting] = useState(false)
  return (
    <>
      <ActionsMenu itemName={competition.name}>
        <DropdownMenuItem
          onClick={() => {
            setOriginal(competition)
            setEditing(true)
          }}
        >
          {text.edit}
        </DropdownMenuItem>
        {team.role === "captain" && (
          <DropdownMenuItem
            variant="destructive"
            onClick={() => setDeleting(true)}
          >
            {text.delete}
          </DropdownMenuItem>
        )}
      </ActionsMenu>
      <EditCompetition
        competition={original}
        open={editing}
        onOpenChange={setEditing}
        onSaved={onChanged}
      />
      <DeleteCompetition
        competition={competition}
        open={deleting}
        onOpenChange={setDeleting}
        onDeleted={onChanged}
      />
    </>
  )
}

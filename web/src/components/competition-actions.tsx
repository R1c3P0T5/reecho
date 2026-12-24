import { useState } from "react"

import type { Competition } from "@/api"
import { ActionsMenu } from "@/components/actions-menu"
import { EditCompetition } from "@/components/edit-competition"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { useText } from "@/i18n/language"

type Props = {
  competition: Competition
  onChanged: () => Promise<void>
}

export function CompetitionActions({ competition, onChanged }: Props) {
  const text = useText()
  const [editing, setEditing] = useState(false)
  return (
    <>
      <ActionsMenu itemName={competition.name}>
        <DropdownMenuItem onClick={() => setEditing(true)}>
          {text.edit}
        </DropdownMenuItem>
      </ActionsMenu>
      <EditCompetition
        competition={competition}
        open={editing}
        onOpenChange={setEditing}
        onSaved={onChanged}
      />
    </>
  )
}

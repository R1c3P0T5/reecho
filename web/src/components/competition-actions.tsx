import { PencilIcon, Trash2Icon } from "lucide-react"
import { useState } from "react"
import { Link } from "react-router"

import type { Competition, Membership } from "@/api"
import { competitionPath } from "@/competition-path"
import { ActionsMenu } from "@/components/actions-menu"
import { DeleteCompetition } from "@/components/delete-competition"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { useText } from "@/i18n/language"

type Props = {
  competition: Competition
  team: Membership
  onChanged: () => Promise<void>
}

export function CompetitionActions({ competition, team, onChanged }: Props) {
  const text = useText()
  const [deleting, setDeleting] = useState(false)
  return (
    <>
      <ActionsMenu itemName={competition.name}>
        <DropdownMenuItem
          render={
            <Link
              to={competitionPath(competition, "information")}
              state={{ editing: true }}
            />
          }
        >
          <PencilIcon />
          {text.edit}
        </DropdownMenuItem>
        {team.role === "captain" && (
          <DropdownMenuItem
            variant="destructive"
            onClick={() => setDeleting(true)}
          >
            <Trash2Icon />
            {text.delete}
          </DropdownMenuItem>
        )}
      </ActionsMenu>
      <DeleteCompetition
        competition={competition}
        open={deleting}
        onOpenChange={setDeleting}
        onDeleted={onChanged}
      />
    </>
  )
}

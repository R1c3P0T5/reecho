import { useNavigate } from "react-router"

import { createTeam, type TeamDetails } from "@/api"
import { FormDialog } from "@/components/form-dialog"
import { TeamForm } from "@/components/team-form"
import { useText } from "@/i18n/language"
import { teamPath } from "@/team-handle"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: () => Promise<void>
}

export function NewTeam({ open, onOpenChange, onCreated }: Props) {
  const text = useText()
  const navigate = useNavigate()

  async function create(details: TeamDetails) {
    const team = await createTeam(details)
    await onCreated()
    onOpenChange(false)
    await navigate(teamPath(team.handle))
  }

  return (
    <FormDialog title={text.newTeam} open={open} onOpenChange={onOpenChange}>
      <TeamForm
        submitLabel={text.create}
        pendingLabel={text.creating}
        onSubmit={create}
      />
    </FormDialog>
  )
}

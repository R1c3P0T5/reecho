import { createTeam, type TeamDetails } from "@/api"
import { TeamForm } from "@/components/team-form"
import { TitledDialog } from "@/components/titled-dialog"
import { itemId, useItemToFocus } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: () => Promise<void>
}

export function NewTeam({ open, onOpenChange, onCreated }: Props) {
  const text = useText()
  const { setItemToFocus, takeItemToFocus } = useItemToFocus()

  async function create(details: TeamDetails) {
    const team = await createTeam(details)
    await onCreated()
    setItemToFocus(itemId("team", team.id))
    onOpenChange(false)
  }

  return (
    <TitledDialog
      title={text.newTeam}
      open={open}
      onOpenChange={onOpenChange}
      elementToFocus={takeItemToFocus}
    >
      <TeamForm
        submitLabel={text.create}
        pendingLabel={text.creating}
        onSubmit={create}
      />
    </TitledDialog>
  )
}

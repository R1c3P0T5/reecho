import { createTeam } from "@/api"
import { TeamNameForm } from "@/components/team-name-form"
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

  async function create(name: string) {
    const team = await createTeam(name)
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
      <TeamNameForm
        submitLabel={text.create}
        pendingLabel={text.creating}
        onSubmit={create}
      />
    </TitledDialog>
  )
}

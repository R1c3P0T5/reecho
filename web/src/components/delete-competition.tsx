import { type Competition, deleteCompetition } from "@/api"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { itemId, useItemToFocus } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = {
  competition: Competition
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted: () => Promise<void>
}

export function DeleteCompetition({
  competition,
  open,
  onOpenChange,
  onDeleted,
}: Props) {
  const text = useText()
  const { setItemToFocus, takeItemToFocus } = useItemToFocus()

  async function confirm() {
    await deleteCompetition(competition.id)
    // This dialog goes together with the competition.
    setItemToFocus(itemId("team", competition.team_id))
    await onDeleted()
  }

  return (
    <ConfirmDialog
      {...text.deleteCompetition}
      object={competition.name}
      confirmLabel={text.delete}
      pendingLabel={text.deleting}
      open={open}
      onOpenChange={onOpenChange}
      onConfirm={confirm}
      elementToFocus={takeItemToFocus}
    />
  )
}

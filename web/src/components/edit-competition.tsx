import {
  type Competition,
  type CompetitionDetails,
  isGone,
  updateCompetition,
} from "@/api"
import { CompetitionForm } from "@/components/competition-form"
import { TitledDialog } from "@/components/titled-dialog"
import { itemId, useItemToFocus } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = {
  competition: Competition
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: () => Promise<void>
}

export function EditCompetition({
  competition,
  open,
  onOpenChange,
  onSaved,
}: Props) {
  const text = useText()
  const { setItemToFocus, takeItemToFocus } = useItemToFocus()

  async function save(details: CompetitionDetails) {
    try {
      await updateCompetition(competition.id, {
        ...details,
        // An unchanged handle may be out of date, and must not undo another edit.
        handle:
          details.handle === competition.handle ? undefined : details.handle,
      })
    } catch (error) {
      if (isGone(error)) {
        // This dialog goes together with the competition.
        setItemToFocus(itemId("team", competition.team_id))
        await onSaved()
      }
      throw error
    }
    await onSaved()
    onOpenChange(false)
  }

  return (
    <TitledDialog
      title={text.editCompetition}
      open={open}
      onOpenChange={onOpenChange}
      elementToFocus={takeItemToFocus}
    >
      <CompetitionForm
        details={competition}
        submitLabel={text.save}
        pendingLabel={text.saving}
        onSubmit={save}
      />
    </TitledDialog>
  )
}

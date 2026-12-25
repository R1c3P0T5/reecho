import { useState } from "react"

import { type Competition, deleteCompetition } from "@/api"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { TypedNameField } from "@/components/typed-name-field"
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
  const [typedName, setTypedName] = useState("")

  function changeOpen(open: boolean) {
    setTypedName("")
    onOpenChange(open)
  }

  async function confirm() {
    await deleteCompetition(competition.id)
    // This dialog goes together with the competition.
    setItemToFocus(itemId("team", competition.team))
    await onDeleted()
  }

  return (
    <ConfirmDialog
      title={text.deleteCompetition.title}
      consequence={text.deleteCompetition.consequence}
      object={competition.name}
      confirmLabel={text.delete}
      pendingLabel={text.deleting}
      open={open}
      confirmDisabled={typedName.trim() !== competition.name}
      onOpenChange={changeOpen}
      onConfirm={confirm}
      elementToFocus={takeItemToFocus}
    >
      <TypedNameField
        label={text.deleteCompetition.typeName}
        value={typedName}
        onChange={setTypedName}
      />
    </ConfirmDialog>
  )
}

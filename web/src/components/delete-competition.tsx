import { Trash2Icon } from "lucide-react"
import { useState } from "react"

import { type Competition, deleteCompetition } from "@/api"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { TypedNameField } from "@/components/typed-name-field"
import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"

type Props = { competition: Competition; onDeleted: () => Promise<void> | void }

export function DeleteCompetition({ competition, onDeleted }: Props) {
  const text = useText()
  const [open, setOpen] = useState(false)
  const [typedName, setTypedName] = useState("")

  async function confirm() {
    await deleteCompetition(competition.id)
    await onDeleted()
  }

  return (
    <>
      <Button
        variant="ghost"
        className="text-muted-foreground"
        onClick={() => {
          setTypedName("")
          setOpen(true)
        }}
      >
        <Trash2Icon data-icon="inline-start" />
        {text.delete}
      </Button>
      <ConfirmDialog
        title={text.deleteCompetition.title}
        consequence={text.deleteCompetition.consequence}
        object={competition.name}
        confirmLabel={text.delete}
        pendingLabel={text.deleting}
        open={open}
        confirmDisabled={typedName.trim() !== competition.name}
        onOpenChange={setOpen}
        onConfirm={confirm}
      >
        <TypedNameField
          label={text.deleteCompetition.typeName}
          value={typedName}
          onChange={setTypedName}
        />
      </ConfirmDialog>
    </>
  )
}

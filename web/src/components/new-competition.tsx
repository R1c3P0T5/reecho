import { PlusIcon } from "lucide-react"
import { useState } from "react"

import { type CompetitionDetails, createCompetition } from "@/api"
import { CompetitionForm } from "@/components/competition-form"
import { TitledDialog } from "@/components/titled-dialog"
import { Button } from "@/components/ui/button"
import { itemId, useItemToFocus } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = { teamId: number; onCreated: () => Promise<void> }

export function NewCompetition({ teamId, onCreated }: Props) {
  const text = useText()
  const [open, setOpen] = useState(false)
  const { setItemToFocus, takeItemToFocus } = useItemToFocus()

  async function create(details: CompetitionDetails) {
    const { id } = await createCompetition(teamId, details)
    await onCreated()
    setItemToFocus(itemId("competition", id))
    setOpen(false)
  }

  return (
    <>
      <Button variant="ghost" onClick={() => setOpen(true)}>
        <PlusIcon data-icon="inline-start" />
        {text.newCompetition}
      </Button>
      <TitledDialog
        title={text.newCompetition}
        open={open}
        onOpenChange={setOpen}
        elementToFocus={takeItemToFocus}
      >
        <CompetitionForm
          submitLabel={text.create}
          pendingLabel={text.creating}
          onSubmit={create}
        />
      </TitledDialog>
    </>
  )
}

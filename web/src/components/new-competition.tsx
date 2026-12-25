import { PlusIcon } from "lucide-react"
import { useState } from "react"

import { type CompetitionDetails, createCompetition } from "@/api"
import { FormDialog } from "@/components/form-dialog"
import { NewCompetitionForm } from "@/components/new-competition-form"
import { Button } from "@/components/ui/button"
import { itemId, useItemToFocus } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = {
  teamId: string
  variant?: "ghost" | "outline"
  onCreated: () => Promise<void>
}

export function NewCompetition({
  teamId,
  variant = "ghost",
  onCreated,
}: Props) {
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
      <Button
        variant={variant}
        className={variant === "outline" ? "border-input" : undefined}
        onClick={() => setOpen(true)}
      >
        <PlusIcon data-icon="inline-start" />
        {text.newCompetition}
      </Button>
      <FormDialog
        title={text.newCompetition}
        open={open}
        onOpenChange={setOpen}
        elementToFocus={takeItemToFocus}
      >
        <NewCompetitionForm teamId={teamId} onSubmit={create} />
      </FormDialog>
    </>
  )
}

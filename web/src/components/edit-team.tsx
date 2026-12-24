import { useState } from "react"

import { type Membership, type TeamDetails, updateTeam } from "@/api"
import { TeamForm } from "@/components/team-form"
import { TitledDialog } from "@/components/titled-dialog"
import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"

type Props = {
  team: Membership
  onEdited: (handle: string) => Promise<void>
}

export function EditTeam({ team, onEdited }: Props) {
  const text = useText()
  const [open, setOpen] = useState(false)
  const [original, setOriginal] = useState(team)

  async function save({ name, handle }: TeamDetails) {
    // An unchanged field may be out of date, and must not undo another edit.
    const edited = await updateTeam(team.id, {
      name: name === original.name ? undefined : name,
      handle: handle === original.handle ? undefined : handle,
    })
    await onEdited(edited.handle)
    setOpen(false)
  }

  return (
    <>
      <Button
        variant="outline"
        className="border-input"
        size="lg"
        onClick={() => {
          setOriginal(team)
          setOpen(true)
        }}
      >
        {text.editTeam}
      </Button>
      <TitledDialog title={text.editTeam} open={open} onOpenChange={setOpen}>
        <TeamForm
          team={original}
          submitLabel={text.save}
          pendingLabel={text.saving}
          onSubmit={save}
        />
      </TitledDialog>
    </>
  )
}

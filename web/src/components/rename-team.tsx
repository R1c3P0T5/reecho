import { useState } from "react"

import { type Membership, renameTeam } from "@/api"
import { TeamNameForm } from "@/components/team-name-form"
import { TitledDialog } from "@/components/titled-dialog"
import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"

type Props = { team: Membership; onRenamed: () => Promise<void> }

export function RenameTeam({ team, onRenamed }: Props) {
  const text = useText()
  const [open, setOpen] = useState(false)

  async function rename(name: string) {
    await renameTeam(team.id, name)
    await onRenamed()
    setOpen(false)
  }

  return (
    <>
      <Button
        variant="outline"
        className="border-input"
        size="lg"
        onClick={() => setOpen(true)}
      >
        {text.rename}
      </Button>
      <TitledDialog title={text.renameTeam} open={open} onOpenChange={setOpen}>
        <TeamNameForm
          currentName={team.name}
          submitLabel={text.save}
          pendingLabel={text.saving}
          onSubmit={rename}
        />
      </TitledDialog>
    </>
  )
}

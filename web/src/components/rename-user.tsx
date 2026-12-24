import { useState } from "react"

import { renameUser, type User } from "@/api"
import { RenameUserForm } from "@/components/rename-user-form"
import { TitledDialog } from "@/components/titled-dialog"
import { Button } from "@/components/ui/button"
import { DialogDescription } from "@/components/ui/dialog"
import { useText } from "@/i18n/language"

type Props = { currentName: string; onRenamed: (user: User) => void }

export function RenameUser({ currentName, onRenamed }: Props) {
  const text = useText()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="ghost" onClick={() => setOpen(true)}>
        {text.changeName}
      </Button>
      <TitledDialog title={text.changeName} open={open} onOpenChange={setOpen}>
        <DialogDescription className="text-pretty">
          {text.nameChangeEffect}
        </DialogDescription>
        <RenameUserForm
          currentName={currentName}
          onSubmit={async ({ name, password }) => {
            onRenamed(await renameUser(name, password))
            setOpen(false)
          }}
        />
      </TitledDialog>
    </>
  )
}

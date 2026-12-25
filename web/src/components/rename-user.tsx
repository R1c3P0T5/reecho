import { useState } from "react"

import { renameUser, type User } from "@/api"
import { RenameUserForm } from "@/components/rename-user-form"
import { useText } from "@/i18n/language"

type Props = {
  currentName: string
  onRenamed: (user: User) => void
  onDone: () => void
}

/** Starts anew each time the edit begins. */
export function RenameUser({ currentName, onRenamed, onDone }: Props) {
  const text = useText()
  const [original] = useState(currentName)
  return (
    <>
      <p className="text-pretty text-muted-foreground">
        {text.nameChangeEffect}
      </p>
      <RenameUserForm
        currentName={original}
        onSubmit={async ({ name, password }) => {
          onRenamed(await renameUser(name, password))
          onDone()
        }}
      />
    </>
  )
}

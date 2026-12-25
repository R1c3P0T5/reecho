import { useState } from "react"

import { type Membership, type TeamDetails, updateTeam } from "@/api"
import { TeamForm } from "@/components/team-form"
import { useText } from "@/i18n/language"

type Props = {
  team: Membership
  onEdited: (handle: string) => Promise<void>
  onDone: () => void
}

/** Starts anew each time the edit begins. */
export function EditTeam({ team, onEdited, onDone }: Props) {
  const text = useText()
  const [original] = useState(team)

  async function save({ name, handle }: TeamDetails) {
    // An unchanged field may be out of date, and must not undo another edit.
    const edited = await updateTeam(team.id, {
      name: name === original.name ? undefined : name,
      handle: handle === original.handle ? undefined : handle,
    })
    await onEdited(edited.handle)
    onDone()
  }

  return (
    <TeamForm
      team={original}
      submitLabel={text.save}
      pendingLabel={text.saving}
      onSubmit={save}
    />
  )
}

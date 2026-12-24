import { useState } from "react"

import { type Membership, removeMember } from "@/api"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"

type Props = {
  team: Membership
  userId: string
  onLeft: () => Promise<void>
}

export function LeaveTeam({ team, userId, onLeft }: Props) {
  const { title, consequence, action, pending } = useText().leaveTeam
  const [open, setOpen] = useState(false)

  async function leave() {
    await removeMember(team.id, userId)
    await onLeft()
  }

  return (
    <>
      <Button
        variant="destructive"
        size="lg"
        className="self-start justify-self-start"
        onClick={() => setOpen(true)}
      >
        {action}
      </Button>
      <ConfirmDialog
        title={title}
        consequence={consequence}
        object={team.name}
        confirmLabel={action}
        pendingLabel={pending}
        open={open}
        onOpenChange={setOpen}
        onConfirm={leave}
      />
    </>
  )
}

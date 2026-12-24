import { PlusIcon } from "lucide-react"
import { useState } from "react"

import { type CreatedInvite, createInvite, type InviteDetails } from "@/api"
import { InviteForm } from "@/components/invite-form"
import { InviteLink } from "@/components/invite-link"
import { TitledDialog } from "@/components/titled-dialog"
import { Button } from "@/components/ui/button"
import { itemId, useItemToFocus } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = { teamId: string; onCreated: () => Promise<void> }

export function NewInvite({ teamId, onCreated }: Props) {
  const text = useText()
  const [open, setOpen] = useState(false)
  const [created, setCreated] = useState<CreatedInvite>()
  const { setItemToFocus, takeItemToFocus } = useItemToFocus()

  async function create(details: InviteDetails) {
    const invite = await createInvite(teamId, details)
    setItemToFocus(itemId("invite", invite.id))
    setCreated(invite)
    await onCreated()
  }

  return (
    <>
      <Button
        variant="ghost"
        onClick={() => {
          setCreated(undefined)
          setOpen(true)
        }}
      >
        <PlusIcon data-icon="inline-start" />
        {text.newInvite}
      </Button>
      <TitledDialog
        title={created ? text.inviteCreated.title : text.newInvite}
        open={open}
        onOpenChange={setOpen}
        elementToFocus={takeItemToFocus}
      >
        {created ? (
          <InviteLink token={created.token} />
        ) : (
          <InviteForm onSubmit={create} />
        )}
      </TitledDialog>
    </>
  )
}

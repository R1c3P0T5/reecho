import { Trash2Icon } from "lucide-react"
import { useState } from "react"

import { deleteInvite, type Invite } from "@/api"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Button } from "@/components/ui/button"
import {
  invitesHeadingId,
  itemId,
  useFocusAfterDialogUnmount,
  useItemToFocus,
} from "@/hooks/use-item-to-focus"
import { formatDateTime } from "@/i18n/format-date-time"
import { useLanguage, useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = {
  invite: Invite
  onDeleted: () => Promise<void>
}

export function DeleteInvite({ invite, onDeleted }: Props) {
  const text = useText()
  const { language } = useLanguage()
  const [open, setOpen] = useState(false)
  const { setItemToFocus, takeItemToFocus } = useItemToFocus()
  useFocusAfterDialogUnmount(
    open,
    itemId("invite", invite.id),
    invitesHeadingId
  )
  const label =
    invite.name ||
    `${text.expires} ${formatDateTime(invite.expires_at, language)}`

  async function confirm() {
    await deleteInvite(invite.id)
    // This dialog goes together with the invite.
    setItemToFocus(invitesHeadingId)
    await onDeleted()
  }

  return (
    <>
      <Button
        variant="ghost"
        aria-label={text.labelled(text.delete) + visibleText(label)}
        onClick={() => setOpen(true)}
      >
        <Trash2Icon data-icon="inline-start" />
        {text.delete}
      </Button>
      <ConfirmDialog
        {...text.deleteInvite}
        object={label}
        confirmLabel={text.delete}
        pendingLabel={text.deleting}
        open={open}
        onOpenChange={setOpen}
        onConfirm={confirm}
        elementToFocus={takeItemToFocus}
      />
    </>
  )
}

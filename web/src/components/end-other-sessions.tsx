import { useState } from "react"

import { endOtherSessions } from "@/api"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Button } from "@/components/ui/button"
import {
  itemId,
  sessionsHeadingId,
  useFocusAfterDialogUnmount,
  useItemToFocus,
} from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = { count: number; onEnded: () => Promise<void> }

const buttonId = itemId("session", "others")

export function EndOtherSessions({ count, onEnded }: Props) {
  const text = useText()
  const [open, setOpen] = useState(false)
  const { setItemToFocus, takeItemToFocus } = useItemToFocus()
  useFocusAfterDialogUnmount(open, buttonId, sessionsHeadingId)

  async function confirm() {
    await endOtherSessions()
    // This dialog goes together with the button.
    setItemToFocus(sessionsHeadingId)
    await onEnded()
  }

  return (
    <>
      <Button id={buttonId} variant="ghost" onClick={() => setOpen(true)}>
        {text.sessions.endOthers.button}
      </Button>
      <ConfirmDialog
        title={text.sessions.endOthers.title(count)}
        object={text.sessions.deviceCount(count)}
        consequence={text.sessions.endOthers.consequence(count)}
        confirmLabel={text.logOut}
        pendingLabel={text.sessions.ending}
        open={open}
        onOpenChange={setOpen}
        onConfirm={confirm}
        elementToFocus={takeItemToFocus}
      />
    </>
  )
}

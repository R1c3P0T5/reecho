import { useState } from "react"

import { endSession, type LoginSession } from "@/api"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Button } from "@/components/ui/button"
import {
  itemId,
  sessionsHeadingId,
  useFocusAfterDialogUnmount,
  useItemToFocus,
} from "@/hooks/use-item-to-focus"
import { describeDevice } from "@/i18n/describe-device"
import { formatDateTime } from "@/i18n/format-date-time"
import { useLanguage, useText } from "@/i18n/language"

type Props = { session: LoginSession; onEnded: () => Promise<void> }

export function EndSession({ session, onEnded }: Props) {
  const text = useText()
  const { language } = useLanguage()
  const [open, setOpen] = useState(false)
  const { setItemToFocus, takeItemToFocus } = useItemToFocus()
  useFocusAfterDialogUnmount(
    open,
    itemId("session", session.id),
    sessionsHeadingId
  )
  // Several devices can have the same browser and system.
  const label = text.sessions.deviceSince(
    describeDevice(session, text),
    formatDateTime(session.created_at, language)
  )

  async function confirm() {
    await endSession(session.id)
    // This dialog goes together with the session.
    setItemToFocus(sessionsHeadingId)
    await onEnded()
  }

  return (
    <>
      <Button
        variant="ghost"
        aria-label={text.labelled(text.logOut) + label}
        onClick={() => setOpen(true)}
      >
        {text.logOut}
      </Button>
      <ConfirmDialog
        {...text.sessions.end}
        object={label}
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

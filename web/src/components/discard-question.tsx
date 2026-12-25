import { useBlocker } from "react-router"

import { LeaveConfirmation } from "@/components/leave-confirmation"
import { useText } from "@/i18n/language"

type Props = {
  /** Whether the user is closing the form. */
  isClosing: boolean
  hasUnsavedInput: () => boolean
  onKeep: () => void
  onDiscard: () => void
}

/** Asks before the user closes a form with unsaved input or leaves its page. */
export function DiscardQuestion({
  isClosing,
  hasUnsavedInput,
  onKeep,
  onDiscard,
}: Props) {
  const text = useText().discardInput
  const blocker = useBlocker(hasUnsavedInput)
  const isLeaving = blocker.state === "blocked"

  function keep() {
    blocker.reset?.()
    onKeep()
  }

  return (
    <LeaveConfirmation
      open={isClosing || isLeaving}
      title={text.title}
      consequence={text.consequence}
      stayLabel={text.keepEditing}
      leaveLabel={text.discard}
      onStay={keep}
      onLeave={isLeaving ? () => blocker.proceed() : onDiscard}
    />
  )
}

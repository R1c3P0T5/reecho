import { useBlocker } from "react-router"

import { LeaveConfirmation } from "@/components/leave-confirmation"
import { useText } from "@/i18n/language"
import { pageKeyOf } from "@/page-key"

type Props = {
  /** Whether the user is closing the form. */
  isClosing: boolean
  hasUnsavedInput: () => boolean
  onKeep: () => void
  onDiscard: () => void
  /** What else happens when the input is discarded by leaving the page. */
  onLeave?: () => void
  /** Set for a form that is its page, which stays while only the search or state of the address changes. */
  isPageForm?: boolean
}

/** Asks before the user closes a form with unsaved input or leaves its page. */
export function DiscardQuestion({
  isClosing,
  hasUnsavedInput,
  onKeep,
  onDiscard,
  onLeave,
  isPageForm,
}: Props) {
  const text = useText().discardInput
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    const isSamePath = currentLocation.pathname === nextLocation.pathname
    // A corrected address leaves the form where it is.
    const isCorrection =
      !isSamePath && pageKeyOf(currentLocation) === pageKeyOf(nextLocation)
    const stays = isCorrection || (isPageForm && isSamePath)
    return !stays && hasUnsavedInput()
  })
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
      onLeave={
        isLeaving
          ? () => {
              onLeave?.()
              blocker.proceed()
            }
          : onDiscard
      }
    />
  )
}

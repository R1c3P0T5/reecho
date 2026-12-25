import { useEffect, useRef } from "react"
import { useBlocker } from "react-router"

import { LeaveConfirmation } from "@/components/leave-confirmation"
import { useText } from "@/i18n/language"
import { heldChecks, holdsTab, type LeaveCheck } from "@/leave-checks"
import { pageKeyOf } from "@/page-key"

/** Asks before the user leaves unsaved input or files on their way. A router takes one blocker, so this is the only one. */
export function LeaveQuestion() {
  const text = useText()
  const held = useRef<LeaveCheck[]>([])
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    const staysOnPath = currentLocation.pathname === nextLocation.pathname
    // A corrected address stays on the page.
    const isCorrection =
      !staysOnPath && pageKeyOf(currentLocation) === pageKeyOf(nextLocation)
    held.current = isCorrection ? [] : heldChecks(staysOnPath)
    return held.current.length > 0
  })

  useEffect(() => {
    const hold = (event: BeforeUnloadEvent) => {
      if (holdsTab()) event.preventDefault()
    }
    addEventListener("beforeunload", hold)
    return () => removeEventListener("beforeunload", hold)
  }, [])

  const words = held.current.some(({ subject }) => subject === "input")
    ? {
        title: text.discardInput.title,
        consequence: text.discardInput.consequence,
        stay: text.discardInput.keepEditing,
        leave: text.discardInput.discard,
      }
    : text.attachments.leave
  return (
    <LeaveConfirmation
      open={blocker.state === "blocked"}
      title={words.title}
      consequence={words.consequence}
      stayLabel={words.stay}
      leaveLabel={words.leave}
      onStay={() => blocker.reset?.()}
      onLeave={() => {
        for (const check of held.current) check.onLeave?.()
        blocker.proceed?.()
      }}
    />
  )
}

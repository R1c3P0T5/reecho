import { useEffect } from "react"

import { useStableCallback } from "@/hooks/use-stable-callback"
import { addLeaveCheck, type LeaveCheck } from "@/leave-checks"

/** Makes leaving ask while the component is there and something of it would be lost. */
export function useLeaveCheck({
  subject,
  isHeld,
  holdsTab,
  onLeave,
}: LeaveCheck) {
  const check = useStableCallback(isHeld)
  const leave = useStableCallback(() => onLeave?.())
  useEffect(
    () => addLeaveCheck({ subject, isHeld: check, holdsTab, onLeave: leave }),
    [subject, check, holdsTab, leave]
  )
}

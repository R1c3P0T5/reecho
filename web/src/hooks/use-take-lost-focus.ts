import { useLayoutEffect, useRef, useState } from "react"

/**
 * For a control that appears as a change removes another: it takes the focus
 * that the other had, unless something else has taken it.
 */
export function useTakeLostFocus<Target extends HTMLElement>() {
  const target = useRef<Target>(null)
  const [focusedBefore] = useState(() => document.activeElement)
  useLayoutEffect(() => {
    const isLost =
      focusedBefore !== null &&
      !focusedBefore.isConnected &&
      document.activeElement === document.body
    if (isLost) target.current?.focus()
  }, [focusedBefore])
  return target
}

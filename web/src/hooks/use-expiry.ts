import { useEffect, useState, useSyncExternalStore } from "react"

import { useStableCallback } from "@/hooks/use-stable-callback"

const expiryMs = 10_000

function subscribeToVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange)
  return () => document.removeEventListener("visibilitychange", onChange)
}

/**
 * Calls `onExpire` after a while in a visible tab, without pointer or focus on
 * the element that takes the returned props. A new `restartKey` starts over.
 */
export function useExpiry(onExpire: () => void, restartKey: unknown) {
  const [isPointedAt, setIsPointedAt] = useState(false)
  const [hasFocus, setHasFocus] = useState(false)
  const isVisible = useSyncExternalStore(
    subscribeToVisibility,
    () => document.visibilityState === "visible"
  )
  const isHeld = isPointedAt || hasFocus || !isVisible
  const expire = useStableCallback(onExpire)

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new key starts the time again
  useEffect(() => {
    if (isHeld) return
    const timer = setTimeout(expire, expiryMs)
    return () => clearTimeout(timer)
  }, [isHeld, restartKey, expire])

  return {
    onPointerEnter: () => setIsPointedAt(true),
    onPointerLeave: () => setIsPointedAt(false),
    onFocus: () => setHasFocus(true),
    onBlur: () => setHasFocus(false),
  }
}

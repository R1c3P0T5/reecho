import { type RefObject, useLayoutEffect } from "react"

import { useStableCallback } from "@/hooks/use-stable-callback"

/** Moves the focus on when an element goes away with it. */
export function useFocusAfterUnmount(
  removed: RefObject<HTMLElement | null>,
  elementToFocus: () => HTMLElement | null | undefined
) {
  const elementToFocusNow = useStableCallback(elementToFocus)
  useLayoutEffect(() => {
    const element = removed.current
    return () => {
      if (!element?.contains(document.activeElement)) return
      // The element to focus can be new on the page as well.
      queueMicrotask(() => elementToFocusNow()?.focus())
    }
  }, [removed, elementToFocusNow])
}

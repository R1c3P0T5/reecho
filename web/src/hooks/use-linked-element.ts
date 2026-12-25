import { useEffect } from "react"
import { useLocation } from "react-router"

import { useIsScrollRestored } from "@/hooks/use-page-scroll"

/** Brings the element that the URL names into view. The browser cannot, because it loads later. */
export function useLinkedElement(id?: string) {
  const { key } = useLocation()
  const isRestored = useIsScrollRestored()

  // biome-ignore lint/correctness/useExhaustiveDependencies: following the same link again brings it back into view
  useEffect(() => {
    if (id === undefined) return
    // By then the timeline has its height, which would move the page.
    const frame = requestAnimationFrame(() => {
      const element = document.getElementById(id)
      if (!isRestored) element?.scrollIntoView({ block: "center" })
      element?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [id, key])
}

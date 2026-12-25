import { useEffect } from "react"
import { useLocation } from "react-router"

import { flagElement } from "@/flags"
import { useIsScrollRestored } from "@/hooks/use-page-scroll"

/** Brings the flag that the URL names into view. The browser cannot, because it loads later. */
export function useLinkedFlag(id?: string) {
  const { key } = useLocation()
  const isRestored = useIsScrollRestored()

  // biome-ignore lint/correctness/useExhaustiveDependencies: following the same link again brings it back into view
  useEffect(() => {
    if (id === undefined) return
    // By then the timeline has its height, which would move the page.
    const frame = requestAnimationFrame(() => {
      const element = flagElement(id)
      if (!isRestored) element?.scrollIntoView({ block: "center" })
      element?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [id, key])
}

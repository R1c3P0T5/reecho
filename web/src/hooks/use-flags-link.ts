import { useEffect } from "react"
import { useLocation } from "react-router"

import { flagsHeadingId } from "@/flags"
import { useIsScrollRestored } from "@/hooks/use-page-scroll"

/** Brings the flags into view when the URL names them. The browser cannot, because they load later. */
export function useFlagsLink() {
  const { hash, key } = useLocation()
  const isRestored = useIsScrollRestored()

  // biome-ignore lint/correctness/useExhaustiveDependencies: following the same link again brings them back into view
  useEffect(() => {
    if (hash !== `#${flagsHeadingId}`) return
    // By then the timeline has its height, which would move the page.
    const frame = requestAnimationFrame(() => {
      const heading = document.getElementById(flagsHeadingId)
      if (!isRestored) heading?.scrollIntoView()
      heading?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [hash, key])
}

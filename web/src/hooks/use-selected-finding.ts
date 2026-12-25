import { useEffect } from "react"
import { useLocation } from "react-router"

import type { Finding } from "@/api"
import { findingElementId, linkedFinding } from "@/findings"
import { useIsScrollRestored } from "@/hooks/use-page-scroll"

/** The finding that the URL names, such as #3. Brings it into view, so that the list must show it. */
export function useSelectedFinding(findings: Finding[]) {
  const { hash, key } = useLocation()
  const selected = linkedFinding(findings, hash)?.number
  const isRestored = useIsScrollRestored()

  // biome-ignore lint/correctness/useExhaustiveDependencies: following the same link again brings it back into view
  useEffect(() => {
    // A link to a comment goes on to the comment.
    if (selected === undefined || hash !== `#${selected}`) return
    // By then the timeline above has its height, which would move the page.
    const frame = requestAnimationFrame(() => {
      const element = document.getElementById(findingElementId(selected))
      if (!isRestored) {
        element?.scrollIntoView({
          block: element.offsetHeight > innerHeight / 2 ? "start" : "center",
        })
      }
      element?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [selected, key])

  return selected
}

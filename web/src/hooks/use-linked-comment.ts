import { useEffect } from "react"
import { useLocation } from "react-router"

import type { Comment } from "@/api"
import { namesComment } from "@/findings"
import { useIsScrollRestored } from "@/hooks/use-page-scroll"

/** Brings the comment that the URL names into view. Returns whether it is one of these. */
export function useLinkedComment(comments: Comment[]) {
  const { hash, key } = useLocation()
  const isLinked = namesComment(hash, comments)
  const isRestored = useIsScrollRestored()

  // biome-ignore lint/correctness/useExhaustiveDependencies: following the same link again brings it back into view
  useEffect(() => {
    if (!isLinked) return
    // By then the timeline above has its height, which would move the page.
    const frame = requestAnimationFrame(() => {
      const element = document.getElementById(hash.slice(1))
      if (!isRestored) element?.scrollIntoView({ block: "center" })
      element?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [isLinked, hash, key])

  return isLinked
}

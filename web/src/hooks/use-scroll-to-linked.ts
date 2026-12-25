import { type RefObject, useLayoutEffect } from "react"
import { useLocation } from "react-router"

/**
 * A map opens at its left, or at the finding that the URL names, such as #3.
 * Later links leave it where it is, because the pointer can be on it.
 */
export function useScrollToLinked(frame: RefObject<HTMLElement | null>) {
  const { hash } = useLocation()

  // biome-ignore lint/correctness/useExhaustiveDependencies: only as the map opens
  useLayoutEffect(() => {
    const area = frame.current
    const node = area?.querySelector<HTMLElement>(
      `[data-node="${CSS.escape(hash.slice(1))}"]`
    )
    if (!area || !node) return
    area.scrollLeft =
      node.offsetLeft - (area.clientWidth - node.offsetWidth) / 2
    area.scrollTop =
      node.offsetTop - (area.clientHeight - node.offsetHeight) / 2
  }, [])
}

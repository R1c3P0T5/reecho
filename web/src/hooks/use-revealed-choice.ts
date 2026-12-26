import { useCallback } from "react"

/** The padding of the scroller and the border of the group, which show beside the first and last. */
const edge = 3

/**
 * Scrolls a group of choices sideways to the chosen one, when it changes and when the group gets a
 * size. The page stays where it is, which scrollIntoView() would not leave so.
 */
export function useRevealedChoice(value: unknown) {
  // A new value needs a new measurement, which a new ref takes.
  // biome-ignore lint/correctness/useExhaustiveDependencies: see above
  return useCallback(
    (scroller: HTMLElement | null) => {
      if (!scroller) return
      const reveal = () => {
        const chosen = scroller.querySelector("[data-checked]")
        if (!chosen) return
        const shown = scroller.getBoundingClientRect()
        const { left, right } = chosen.getBoundingClientRect()
        const before = shown.left + edge - left
        const after = right - (shown.right - edge)
        if (before > 0) scroller.scrollLeft -= before
        else if (after > 0) scroller.scrollLeft += after
      }
      // Also reports the first size, and that of a group that was hidden.
      const observer = new ResizeObserver(reveal)
      observer.observe(scroller)
      return () => observer.disconnect()
    },
    [value]
  )
}

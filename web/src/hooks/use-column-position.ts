import { type RefObject, useEffect, useLayoutEffect, useRef } from "react"

import { type ChallengeState, challengeStates } from "@/api"
import { reducedMotion } from "@/hooks/use-card-landing"
import { useIsPhone } from "@/hooks/use-is-phone"

type Options = {
  shownState: ChallengeState
  onShow: (state: ChallengeState) => void
  /** Whether a card is being dragged, under which the columns rest. */
  isHeld: boolean
  /** Whether the area got an earlier position back, which then says what is shown. */
  isRestored: boolean
}

const glide = () => (reducedMotion.matches ? "instant" : "smooth")
/** A smooth scroll that reports nothing for this long has ended, or a finger has stopped it. */
const settledMs = 150

/** Keeps the scroll position of a phone's columns and the shown state the same. Returns the events of the area. */
export function useColumnPosition(
  area: RefObject<HTMLElement | null>,
  { shownState, onShow, isHeld, isRestored }: Options
) {
  const isPhone = useIsPhone()
  /** The column that the area is at, or scrolls to. */
  const column = useRef<ChallengeState>(undefined)
  /** Whether a smooth scroll is on its way there, past columns that are not to be shown. */
  const isScrolling = useRef(false)
  const isRestoring = useRef(isRestored)
  const settling = useRef<ReturnType<typeof setTimeout>>(undefined)

  const leftOf = (element: HTMLElement, state: ChallengeState) =>
    challengeStates.indexOf(state) * element.clientWidth
  const columnAt = (element: HTMLElement) =>
    challengeStates[Math.round(element.scrollLeft / element.clientWidth)]

  function scrollTo(state: ChallengeState, behavior: ScrollBehavior) {
    const element = area.current
    if (!element) return
    const left = leftOf(element, state)
    column.current = state
    isScrolling.current =
      behavior === "smooth" && Math.abs(element.scrollLeft - left) >= 1
    element.scrollTo({ left, behavior })
    if (isScrolling.current) awaitRest()
  }

  function awaitRest() {
    clearTimeout(settling.current)
    settling.current = setTimeout(interrupt, settledMs)
  }

  function showColumnAt(element: HTMLElement) {
    const state = columnAt(element)
    if (!state || state === column.current) return
    column.current = state
    onShow(state)
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: only these change where the area has to be
  useLayoutEffect(() => {
    if (!isPhone) {
      column.current = undefined
      isRestoring.current = false
      return
    }
    if (!area.current) return
    if (isRestoring.current) {
      const restored = columnAt(area.current)
      if (restored && restored !== shownState) return onShow(restored)
      isRestoring.current = false
      column.current = shownState
    }
    if (column.current !== shownState) {
      scrollTo(shownState, column.current ? glide() : "instant")
    }
  }, [isPhone, shownState])

  // A card can be picked up, or let go of, while the area is between two columns.
  // Not a layout effect: the focus of a moved card, which is one, would scroll after it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: scrolls when a drag starts and ends
  useEffect(() => {
    const align = () => {
      if (isPhone && column.current) scrollTo(column.current, "instant")
    }
    align()
    // Chromium adds the rest of a running glide to a scroll that comes during it.
    const again = setTimeout(align, settledMs)
    return () => clearTimeout(again)
  }, [isHeld])

  // Not every browser keeps the snapped column when the width changes.
  // biome-ignore lint/correctness/useExhaustiveDependencies: scrollTo() reads refs only
  useEffect(() => {
    const element = area.current
    if (!isPhone || !element) return
    let width = element.clientWidth
    const observer = new ResizeObserver(() => {
      if (element.clientWidth === width) return
      width = element.clientWidth
      if (column.current) scrollTo(column.current, "instant")
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [isPhone, area])

  useEffect(() => () => clearTimeout(settling.current), [])

  /** The smooth scroll is over, wherever it got. */
  function interrupt() {
    if (!isScrolling.current || !area.current) return
    isScrolling.current = false
    showColumnAt(area.current)
  }

  return {
    // The browser takes the pointer over when a finger starts to scroll.
    onPointerCancel: interrupt,
    onWheel: interrupt,
    onKeyDown: interrupt,
    onScroll: () => {
      const element = area.current
      if (!isPhone || !element) return
      if (!isScrolling.current) return showColumnAt(element)
      const state = column.current
      awaitRest()
      // Positions are fractional where the width is.
      if (state && Math.abs(element.scrollLeft - leftOf(element, state)) < 4) {
        isScrolling.current = false
      }
    },
  }
}

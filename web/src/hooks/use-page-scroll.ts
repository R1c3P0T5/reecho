import { useLayoutEffect, useState } from "react"
import { NavigationType, useLocation, useNavigationType } from "react-router"

import { pageKeyOf } from "@/page-key"
import { saveScrollPosition, scrollPosition } from "@/scroll-positions"

const pageArea = "page"

/** Opens a page at its top, and on Back and Forward where the user left it. */
export function usePageScroll() {
  const location = useLocation()
  const { key } = location
  const pageKey = pageKeyOf(location)
  const isPop = useNavigationType() === NavigationType.Pop
  const [restored, setRestored] = useState<ScrollToOptions>()

  // Must not wait for the browser to paint, or the first scroll event would count for the page before.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a filter or a link within a page keeps the position
  useLayoutEffect(() => {
    const position = isPop ? scrollPosition(key, pageArea) : undefined
    if (!position) scrollTo(0, 0)
    setRestored(position && { ...position })
  }, [pageKey])

  useLayoutEffect(
    () => saveScrollPosition(key, pageArea, document.documentElement),
    [key]
  )

  // One render later, because the timelines and the map have no height before they know their width.
  useLayoutEffect(() => {
    if (restored) scrollTo(restored)
  }, [restored])

  useLayoutEffect(() => {
    // The browser would scroll the page that is still shown.
    history.scrollRestoration = "manual"
    return () => {
      history.scrollRestoration = "auto"
    }
  }, [])
}

/** Whether Back or Forward opened the page at this location, so that it keeps its position. */
export function useIsScrollRestored() {
  const { key } = useLocation()
  const isPop = useNavigationType() === NavigationType.Pop
  const [restoredKey] = useState(() =>
    isPop && scrollPosition(key, pageArea) ? key : undefined
  )
  return key === restoredKey
}

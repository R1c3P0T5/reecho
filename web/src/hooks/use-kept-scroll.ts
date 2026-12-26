import { type RefObject, useLayoutEffect, useState } from "react"
import { NavigationType, useLocation, useNavigationType } from "react-router"

import { saveScrollPosition, scrollPosition } from "@/scroll-positions"

/** Gives an area that scrolls on its own its position back on Back and Forward, and tells whether it did. */
export function useKeptScroll(
  area: RefObject<HTMLElement | null>,
  name: string
) {
  const { key } = useLocation()
  const isPop = useNavigationType() === NavigationType.Pop
  const [restored] = useState(() =>
    isPop ? scrollPosition(key, name) : undefined
  )

  useLayoutEffect(() => {
    if (restored) area.current?.scrollTo(restored)
  }, [area, restored])

  useLayoutEffect(
    () =>
      area.current ? saveScrollPosition(key, name, area.current) : undefined,
    [area, key, name]
  )

  return restored !== undefined
}

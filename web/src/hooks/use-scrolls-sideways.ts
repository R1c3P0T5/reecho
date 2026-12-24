import { type RefObject, useEffect, useState } from "react"

/** Tells whether the content of an element is wider than the element. */
export function useScrollsSideways(area: RefObject<HTMLElement | null>) {
  const [scrolls, setScrolls] = useState(false)

  // Runs after every render, because the content can change without a resize.
  useEffect(() => {
    const element = area.current
    if (!element) return
    const observer = new ResizeObserver(() =>
      setScrolls(element.scrollWidth > element.clientWidth)
    )
    observer.observe(element)
    return () => observer.disconnect()
  })
  return scrolls
}

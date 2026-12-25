import { type RefObject, useEffect, useState } from "react"

type Axis = "width" | "height"

/** Tells whether the content of an element is larger than the element. */
export function useOverflow(area: RefObject<HTMLElement | null>, axis: Axis) {
  const [overflows, setOverflows] = useState(false)

  // Runs after every render, because the content can change without a resize.
  useEffect(() => {
    const element = area.current
    if (!element) return
    const observer = new ResizeObserver(() =>
      setOverflows(
        axis === "width"
          ? element.scrollWidth > element.clientWidth
          : element.scrollHeight > element.clientHeight
      )
    )
    observer.observe(element)
    return () => observer.disconnect()
  })
  return overflows
}

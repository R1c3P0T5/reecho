import { useCallback, useState } from "react"

/** Follows the width of an element, which is 0 before the first measurement. */
export function useWidth() {
  const [width, setWidth] = useState(0)
  const element = useCallback((measured: HTMLElement | null) => {
    if (!measured) return
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.floor(entry.contentRect.width))
    )
    observer.observe(measured)
    return () => observer.disconnect()
  }, [])
  return [element, width] as const
}

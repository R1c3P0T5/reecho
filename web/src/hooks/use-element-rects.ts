import { type RefObject, useLayoutEffect, useState } from "react"

import type { Box } from "@/finding-routes"

const none: Map<number, Box> = new Map()

/** Measures the items of a list, whose numbers are in `data-number`, whenever one of them changes. */
export function useElementRects(
  list: RefObject<HTMLElement | null>,
  items: unknown
) {
  const [boxes, setBoxes] = useState(none)

  // biome-ignore lint/correctness/useExhaustiveDependencies: other items need other observations
  useLayoutEffect(() => {
    const element = list.current
    if (!element) return
    const elements = [...element.querySelectorAll<HTMLElement>("[data-number]")]
    const measure = () =>
      setBoxes(
        new Map(
          elements.map(({ dataset, offsetTop, offsetHeight }) => [
            Number(dataset.number),
            { top: offsetTop, height: offsetHeight },
          ])
        )
      )
    measure()
    const observer = new ResizeObserver(measure)
    for (const each of elements) observer.observe(each)
    return () => observer.disconnect()
  }, [list, items])

  return boxes
}

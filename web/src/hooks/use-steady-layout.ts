import { useState } from "react"

import type { Layout } from "@/map-layout"

type Drawn = { layout: Layout; view: string }

function movesNodes(from: Layout, to: Layout) {
  return [...from.boxes].some(([id, box]) => {
    const next = to.boxes.get(id)
    return (
      !next ||
      next.x !== box.x ||
      next.y !== box.y ||
      next.height !== box.height
    )
  })
}

/**
 * Gives the last drawing while someone points at it and the next one would move what is there.
 * A change of `view`, which the user asks for, always shows.
 */
export function useSteadyLayout<Value extends Drawn>(
  next: Value,
  isPointing: boolean
) {
  const [shown, setShown] = useState(next)
  const holds =
    isPointing &&
    shown.view === next.view &&
    movesNodes(shown.layout, next.layout)
  if (shown !== next && !holds) setShown(next)
  return { drawn: holds ? shown : next, isHeld: holds }
}

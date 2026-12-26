import { type RefObject, useLayoutEffect, useRef } from "react"

import type { Position } from "@/pointer-drag"

type Kept = {
  id: string
  /** The place in the node, as parts of its width and height. */
  part: Position
  /** Where on the screen that place was. */
  at: Position
  /** Whether the page scrolls for what the area cannot. */
  scrollsPage: boolean
}

/**
 * Keeps a node of the map where it is on the screen through the next render, as far as the scroll
 * ranges allow. The node is the one at the given point, or else the nearest.
 * Without a point, it is the one nearest to the middle of the area, and the page stays.
 */
export function useKeptNode(area: RefObject<HTMLElement | null>) {
  const kept = useRef<Kept>(undefined)

  useLayoutEffect(() => {
    const keeping = kept.current
    const element = area.current
    kept.current = undefined
    if (!keeping || !element) return
    const { id, part, at, scrollsPage } = keeping
    const node = element.querySelector(`[data-node="${CSS.escape(id)}"]`)
    if (!node) return
    const box = node.getBoundingClientRect()
    element.scrollLeft += box.left + box.width * part.x - at.x
    const down = box.top + box.height * part.y - at.y
    const before = element.scrollTop
    element.scrollTop += down
    if (scrollsPage) window.scrollBy(0, down - (element.scrollTop - before))
  })

  return (point?: Position) => {
    const element = area.current
    if (!element) return
    const frame = element.getBoundingClientRect()
    const from = point ?? {
      x: frame.left + frame.width / 2,
      y: frame.top + frame.height / 2,
    }
    const nearest = [...element.querySelectorAll<HTMLElement>("[data-node]")]
      .map((node) => {
        const box = node.getBoundingClientRect()
        const away = Math.hypot(
          Math.max(box.left - from.x, 0, from.x - box.right),
          Math.max(box.top - from.y, 0, from.y - box.bottom)
        )
        return { id: node.dataset.node ?? "", box, away }
      })
      .sort((a, b) => a.away - b.away)[0]
    if (!nearest) return
    const { id, box, away } = nearest
    const part =
      away > 0
        ? { x: 0.5, y: 0.5 }
        : {
            x: (from.x - box.left) / box.width,
            y: (from.y - box.top) / box.height,
          }
    const at = {
      x: box.left + box.width * part.x,
      y: box.top + box.height * part.y,
    }
    kept.current = { id, part, at, scrollsPage: point !== undefined }
  }
}

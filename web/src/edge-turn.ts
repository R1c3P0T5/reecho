import type { Position } from "@/pointer-drag"

const edgeWidth = 40
const firstDelayMs = 300
/** Long enough to see a column before the next one comes. */
const nextDelayMs = 800
/** A finger that means to rest still moves this far. */
const restingPx = 8

/** Follows a held card and turns the page of a `[data-turns-at-edge]` area while the card is at a side of the window. */
export function followEdges(onTurn: (step: -1 | 1) => void) {
  // A card picked up at a side would turn the page at once.
  let isArmed = false
  let side: -1 | 0 | 1 = 0
  let due = 0

  return ({ x, y }: Position, moved: Position) => {
    const area = document
      .elementFromPoint(x, y)
      ?.closest("[data-turns-at-edge]")
    const width = document.documentElement.clientWidth
    const at = !area ? 0 : x < edgeWidth ? -1 : x > width - edgeWidth ? 1 : 0
    isArmed ||= at === 0 || Math.hypot(moved.x, moved.y) > restingPx
    if (at === 0 || !isArmed) {
      side = 0
      return
    }
    const now = performance.now()
    if (at !== side) {
      side = at
      due = now + firstDelayMs
    } else if (now >= due) {
      due = now + nextDelayMs
      onTurn(at)
    }
  }
}

import { challengeNodeId } from "@/finding-graph"
import type { Box, Layout, Size } from "@/map-layout"
import type { Position } from "@/pointer-drag"

/** Where the drawing is on the canvas: its top left corner and its scale. */
export type View = Position & { scale: number }

export const maxScale = 2.5
/** The smallest scale at which the text of a node reads well. */
const readableScale = 0.6
/** Kept free around the drawing, and below it for the controls. */
const margin = 16
const controlsRoom = 56
/** As much of a node stays on the canvas. */
const inSight = 48

const clamp = (value: number, low: number, high: number) =>
  Math.min(Math.max(value, low), high)

/** The whole drawing in the middle, not larger than its own size. */
export function fitView(canvas: Size, drawing: Size): View {
  const height = canvas.height - controlsRoom - margin
  const scale = Math.min(
    1,
    (canvas.width - 2 * margin) / drawing.width,
    height / drawing.height
  )
  return {
    scale,
    x: (canvas.width - drawing.width * scale) / 2,
    y: margin + (height - drawing.height * scale) / 2,
  }
}

/** All of the drawing if the text stays readable, or else its start with the challenge in view. */
export function openingView(canvas: Size, layout: Layout): View {
  const fitted = fitView(canvas, layout)
  if (fitted.scale >= readableScale) return fitted
  const scale = readableScale
  const width = layout.width * scale
  const height = layout.height * scale
  const bottom = canvas.height - controlsRoom
  const start = layout.boxes.get(challengeNodeId) as Box
  return {
    scale,
    x: width <= canvas.width - 2 * margin ? (canvas.width - width) / 2 : margin,
    y:
      height <= bottom - margin
        ? (margin + bottom - height) / 2
        : clamp(
            canvas.height / 2 - (start.y + start.height / 2) * scale,
            bottom - height,
            margin
          ),
  }
}

export const minScale = (canvas: Size, drawing: Size) =>
  Math.min(fitView(canvas, drawing).scale, readableScale)

/** Scales around a point of the canvas, which keeps its place. */
export function zoomedAt(view: View, scale: number, at: Position): View {
  const by = scale / view.scale
  return {
    scale,
    x: at.x - (at.x - view.x) * by,
    y: at.y - (at.y - view.y) * by,
  }
}

/** How far a span has to move for `needed` of it to be between 0 and `length`. */
function shortfall(start: number, size: number, length: number) {
  const needed = Math.min(inSight, size)
  if (start + size < needed) return needed - start - size
  return Math.min(0, length - needed - start)
}

/** Moves the view as little as needed for one node to show. */
export function keptInSight(view: View, canvas: Size, layout: Layout): View {
  let nearest = { x: 0, y: 0, away: Number.POSITIVE_INFINITY }
  for (const box of layout.boxes.values()) {
    const x = shortfall(
      view.x + box.x * view.scale,
      box.width * view.scale,
      canvas.width
    )
    const y = shortfall(
      view.y + box.y * view.scale,
      box.height * view.scale,
      canvas.height
    )
    const away = Math.hypot(x, y)
    if (away < nearest.away) nearest = { x, y, away }
    if (away === 0) return view
  }
  return { ...view, x: view.x + nearest.x, y: view.y + nearest.y }
}

/** Moves the view as little as needed to show a box whole, or its start. */
export function revealed(view: View, canvas: Size, box: Box): View {
  const move = (start: number, size: number, low: number, high: number) => {
    if (start < low) return low - start
    return Math.max(low - start, Math.min(0, high - start - size))
  }
  return {
    scale: view.scale,
    x:
      view.x +
      move(
        view.x + box.x * view.scale,
        box.width * view.scale,
        margin,
        canvas.width - margin
      ),
    y:
      view.y +
      move(
        view.y + box.y * view.scale,
        box.height * view.scale,
        margin,
        canvas.height - controlsRoom
      ),
  }
}

/** Keeps the node nearest to the middle in its place when the layout changes. */
export function anchored(
  view: View,
  canvas: Size,
  from: Layout,
  to: Layout
): View {
  let nearest = { x: 0, y: 0, away: Number.POSITIVE_INFINITY }
  for (const [id, box] of from.boxes) {
    const next = to.boxes.get(id)
    if (!next) continue
    const away = Math.hypot(
      view.x + (box.x + box.width / 2) * view.scale - canvas.width / 2,
      view.y + (box.y + box.height / 2) * view.scale - canvas.height / 2
    )
    if (away < nearest.away) {
      nearest = { x: box.x - next.x, y: box.y - next.y, away }
    }
  }
  return {
    scale: view.scale,
    x: view.x + nearest.x * view.scale,
    y: view.y + nearest.y * view.scale,
  }
}

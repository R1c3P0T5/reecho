import {
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  useCallback,
  useRef,
  useState,
} from "react"

const maxZoom = 8
const keyZoom = 1.5
/** In pixels. */
const keyPan = 80
const wheelLine = 16
/** A pointer that moves farther than this drags. */
const dragThreshold = 3

type Point = { x: number; y: number }
type View = Point & { scale: number }

const fitted: View = { scale: 1, x: 0, y: 0 }

const arrowPans: Partial<Record<string, Point>> = {
  ArrowLeft: { x: keyPan, y: 0 },
  ArrowRight: { x: -keyPan, y: 0 },
  ArrowUp: { x: 0, y: keyPan },
  ArrowDown: { x: 0, y: -keyPan },
}

function clamp(value: number, low: number, high: number) {
  return Math.min(Math.max(value, low), high)
}

/** Keeps the zoomed picture over all of the room that it has unzoomed. */
function panned(view: View, by: Point, image: HTMLElement): View {
  const roomX = ((view.scale - 1) * image.offsetWidth) / 2
  const roomY = ((view.scale - 1) * image.offsetHeight) / 2
  return {
    scale: view.scale,
    x: clamp(view.x + by.x, -roomX, roomX),
    y: clamp(view.y + by.y, -roomY, roomY),
  }
}

/** Zooms around a point of the window, which keeps its place. */
function zoomed(
  view: View,
  factor: number,
  at: Point,
  image: HTMLImageElement
): View {
  const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = image
  // A picture that was shrunk to fit can always reach its own size.
  const max = Math.max(maxZoom, image.naturalWidth / offsetWidth)
  const scale = clamp(view.scale * factor, 1, max)
  const step = scale / view.scale
  const x = (at.x - offsetLeft - offsetWidth / 2) * (1 - step) + view.x * step
  const y = (at.y - offsetTop - offsetHeight / 2) * (1 - step) + view.y * step
  return panned({ scale, x, y }, { x: 0, y: 0 }, image)
}

function center(image: HTMLElement): Point {
  return {
    x: image.offsetLeft + image.offsetWidth / 2,
    y: image.offsetTop + image.offsetHeight / 2,
  }
}

/** The middle of the pressed pointers, and how far they are from it. */
function grip(points: Point[]) {
  const x = points.reduce((sum, point) => sum + point.x, 0) / points.length
  const y = points.reduce((sum, point) => sum + point.y, 0) / points.length
  const spread = Math.hypot(points[0].x - x, points[0].y - y)
  return { x, y, spread }
}

/** Zooms and pans a picture by wheel, pointers and keys, inside a surface that covers the window. */
export function useZoomAndPan(onBackgroundClick: () => void) {
  const image = useRef<HTMLImageElement>(null)
  const pointers = useRef(new Map<number, Point>())
  const pressedAt = useRef<Point>({ x: 0, y: 0 })
  const hasDragged = useRef(false)
  const [view, setView] = useState(fitted)
  const [isPressed, setIsPressed] = useState(false)

  const change = useCallback(
    (next: (view: View, image: HTMLImageElement) => View) => {
      const element = image.current
      if (element) setView((view) => next(view, element))
    },
    []
  )

  // React listens to the wheel passively, which cannot stop the page from zooming.
  const surface = useCallback(
    (element: HTMLElement | null) => {
      function wheel(event: WheelEvent) {
        event.preventDefault()
        const delta = event.deltaY * (event.deltaMode ? wheelLine : 1)
        const at = { x: event.clientX, y: event.clientY }
        change((view, image) =>
          zoomed(view, Math.exp(-delta * 0.002), at, image)
        )
      }
      const reset = () => setView(fitted)
      element?.addEventListener("wheel", wheel, { passive: false })
      addEventListener("resize", reset)
      return () => {
        element?.removeEventListener("wheel", wheel)
        removeEventListener("resize", reset)
      }
    },
    [change]
  )

  function press(event: PointerEvent) {
    const target = event.target as Element
    if (event.button !== 0 || target.closest("a, button")) return
    // Keeps the target of the click, so that a drag from the picture does not end on the background.
    target.setPointerCapture(event.pointerId)
    const at = { x: event.clientX, y: event.clientY }
    hasDragged.current = pointers.current.size > 0
    pressedAt.current = at
    pointers.current.set(event.pointerId, at)
    setIsPressed(true)
  }

  function move(event: PointerEvent) {
    if (!pointers.current.has(event.pointerId)) return
    const at = { x: event.clientX, y: event.clientY }
    const from = pressedAt.current
    if (Math.hypot(at.x - from.x, at.y - from.y) > dragThreshold)
      hasDragged.current = true
    const before = grip([...pointers.current.values()])
    pointers.current.set(event.pointerId, at)
    const after = grip([...pointers.current.values()])
    const factor = before.spread ? after.spread / before.spread : 1
    const by = { x: after.x - before.x, y: after.y - before.y }
    // Zooms first: a picture at its first size has no room to pan.
    change((view, image) =>
      panned(zoomed(view, factor, before, image), by, image)
    )
  }

  function release(event: PointerEvent) {
    pointers.current.delete(event.pointerId)
    setIsPressed(pointers.current.size > 0)
  }

  function click(event: MouseEvent) {
    if (event.target === event.currentTarget && !hasDragged.current)
      onBackgroundClick()
  }

  function pressKey(event: KeyboardEvent) {
    // With these, + and - zoom the page.
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const factor = { "+": keyZoom, "=": keyZoom, "-": 1 / keyZoom }[event.key]
    const by = arrowPans[event.key]
    if (factor)
      change((view, image) => zoomed(view, factor, center(image), image))
    else if (by) change((view, image) => panned(view, by, image))
    else if (event.key === "0") setView(fitted)
  }

  const cursor = view.scale === 1 ? "default" : isPressed ? "grabbing" : "grab"
  return {
    image,
    surface,
    style: {
      transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
      cursor,
    },
    handlers: {
      onPointerDown: press,
      onPointerMove: move,
      onPointerUp: release,
      onPointerCancel: release,
      onClick: click,
    },
    pressKey,
  }
}

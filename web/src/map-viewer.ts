import type { Layout, Size } from "@/map-layout"
import {
  anchored,
  fitView,
  keptInSight,
  maxScale,
  minScale,
  openingView,
  revealed,
  type View,
  zoomedAt,
} from "@/map-view"
import type { Position } from "@/pointer-drag"

/** A press that moves less than this far is a click. */
const slop = 4
/** One press of a zoom button or key. */
const zoomStep = 1.35
/** How far an arrow key moves. */
const keyPan = 80
const wheelLine = 16
/** A notch of a mouse wheel counts as no more than this, to zoom by about a quarter. */
const wheelZoomLimit = 25
const ease = "transform 160ms ease-out"

const arrowPans: Partial<Record<string, Position>> = {
  ArrowLeft: { x: keyPan, y: 0 },
  ArrowRight: { x: -keyPan, y: 0 },
  ArrowUp: { x: 0, y: keyPan },
  ArrowDown: { x: 0, y: -keyPan },
}

/** Which of the controls would change something. */
export type MapLimits = {
  canZoomIn: boolean
  canZoomOut: boolean
  isFitted: boolean
}

/** A view that the user has chosen. */
export type ChosenView = { placed: "fit" | "user"; view: View }

/** Safari's event for a pinch, which TypeScript does not list. */
type GestureEvent = MouseEvent & { scale: number }

/**
 * Moves and scales the drawing on its canvas by wheel, pointers and keys.
 * It writes to the elements itself, so that a movement renders nothing.
 */
export function createMapViewer(
  onLimits: (limits: MapLimits) => void,
  chosen: ChosenView | undefined,
  onChoose: (chosen: ChosenView) => void
) {
  let canvas: HTMLElement | null = null
  let drawing: HTMLElement | null = null
  let layout: Layout | undefined
  let focused = ""
  let size: Size = { width: 0, height: 0 }
  let view: View = chosen?.view ?? { x: 0, y: 0, scale: 1 }
  /** Until the user moves something, a new size of the canvas places the drawing anew. */
  let placed: "opening" | "fit" | "user" = chosen?.placed ?? "opening"
  let limits: MapLimits | undefined

  function draw(next: View, isEased = false) {
    if (!canvas || !drawing || !layout || !size.width) return
    view = keptInSight(next, size, layout)
    if (placed !== "opening") onChoose({ placed, view })
    const eases =
      isEased && !matchMedia("(prefers-reduced-motion: reduce)").matches
    drawing.style.transition = eases ? ease : ""
    // A fraction of a device pixel blurs the text.
    const snap = (value: number) =>
      Math.round(value * devicePixelRatio) / devicePixelRatio
    drawing.style.transform = `translate(${snap(view.x)}px, ${snap(view.y)}px) scale(${view.scale})`
    // A tooltip follows its node on scroll, which a transform does not send.
    canvas.dispatchEvent(new Event("scroll"))
    report()
  }

  function report() {
    if (!layout) return
    const next = {
      canZoomIn: view.scale < maxScale - 0.001,
      canZoomOut: view.scale > minScale(size, layout) + 0.001,
      isFitted: isSame(view, fitView(size, layout)),
    }
    if (
      limits?.canZoomIn === next.canZoomIn &&
      limits.canZoomOut === next.canZoomOut &&
      limits.isFitted === next.isFitted
    )
      return
    limits = next
    onLimits(next)
  }

  const isSame = (a: View, b: View) =>
    Math.abs(a.x - b.x) < 1 &&
    Math.abs(a.y - b.y) < 1 &&
    Math.abs(a.scale - b.scale) < 0.001

  function move(next: View, isEased = false) {
    placed = "user"
    draw(next, isEased)
  }

  /** The view at a scale that stays within the limits. */
  function scaled(factor: number, at: Position) {
    if (!layout) return view
    // The limit can lie above the scale of a drawing that has shrunk since.
    const low = Math.min(minScale(size, layout), view.scale)
    const scale = Math.min(Math.max(view.scale * factor, low), maxScale)
    return zoomedAt(view, scale, at)
  }

  const middle = () => ({ x: size.width / 2, y: size.height / 2 })

  function zoom(by: 1 | -1) {
    move(scaled(zoomStep ** by, middle()), true)
  }

  function fit() {
    if (!layout) return
    placed = "fit"
    draw(fitView(size, layout), true)
  }

  /** Where the drawing goes on a canvas that has not shown it yet. */
  function start(canvas: Size, drawn: Layout) {
    if (placed === "user") return view
    return placed === "fit"
      ? fitView(canvas, drawn)
      : openingView(canvas, drawn, focused)
  }

  function resize(next: Size) {
    // A hidden canvas has no size.
    if (!next.width || !next.height) return
    if (next.width === size.width && next.height === size.height) return
    const last = size
    size = next
    if (!layout) return
    if (placed === "user" && last.width) {
      draw({
        scale: view.scale,
        x: view.x + (next.width - last.width) / 2,
        y: view.y + (next.height - last.height) / 2,
      })
    } else {
      draw(start(size, layout))
    }
  }

  function show(next: Layout, focus: string) {
    const last = layout
    layout = next
    focused = focus
    if (!size.width) return
    if (last) draw(anchored(view, size, last, next))
    else draw(start(size, next))
  }

  /** Listens on the area that holds the canvas and its controls. */
  function attach(area: HTMLElement) {
    canvas = area.querySelector<HTMLElement>("[data-canvas]")
    const surface = canvas
    drawing = surface?.firstElementChild as HTMLElement
    if (!surface) return
    const listeners = new AbortController()
    const { signal } = listeners

    const inCanvas = ({ clientX, clientY }: MouseEvent): Position => {
      const box = surface.getBoundingClientRect()
      return {
        x: clientX - box.left - surface.clientLeft,
        y: clientY - box.top - surface.clientTop,
      }
    }

    /** The pressed pointers, at their last places. */
    const pointers = new Map<number, Position>()
    /** Outlives the press, for the click that follows it. */
    let isDrag = false

    function press(event: PointerEvent) {
      if (event.pointerType === "mouse" && event.button !== 0) return
      // The first finger or button of a gesture: none of an earlier one is left.
      if (event.isPrimary) {
        pointers.clear()
        isDrag = false
      }
      pointers.set(event.pointerId, inCanvas(event))
      if (pointers.size > 1) isDrag = true
    }

    function drag(event: PointerEvent) {
      const from = pointers.get(event.pointerId)
      if (!from) return
      // A release outside the canvas before the drag goes unnoticed.
      if (event.pointerType === "mouse" && !(event.buttons & 1)) {
        pointers.delete(event.pointerId)
        return
      }
      const to = inCanvas(event)
      if (!isDrag && Math.hypot(to.x - from.x, to.y - from.y) < slop) return
      isDrag = true
      for (const id of pointers.keys()) surface?.setPointerCapture(id)
      const before = grip()
      pointers.set(event.pointerId, to)
      const after = grip()
      const next = scaled(
        before.spread ? after.spread / before.spread : 1,
        before
      )
      move({
        scale: next.scale,
        x: next.x + after.x - before.x,
        y: next.y + after.y - before.y,
      })
    }

    /** The middle of the first two pointers, and how far apart they are. */
    function grip() {
      const [a, b = a] = pointers.values()
      return {
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        spread: Math.hypot(a.x - b.x, a.y - b.y),
      }
    }

    function release(event: PointerEvent) {
      pointers.delete(event.pointerId)
    }

    function click(event: MouseEvent) {
      // A click from the keyboard has no detail.
      if (!isDrag || event.detail === 0) return
      event.preventDefault()
      event.stopPropagation()
    }

    function doubleClick(event: MouseEvent) {
      if (!(event.target as Element).closest("[data-node]")) fit()
    }

    function wheel(event: WheelEvent) {
      event.preventDefault()
      const unit = event.deltaMode ? wheelLine : 1
      let [x, y] = [event.deltaX * unit, event.deltaY * unit]
      if (event.ctrlKey || event.metaKey) {
        const turn = Math.min(Math.max(y, -wheelZoomLimit), wheelZoomLimit)
        move(scaled(Math.exp(-turn / 100), inCanvas(event)))
        return
      }
      // Not every browser turns the wheel sideways with Shift.
      if (event.shiftKey && !x) [x, y] = [y, 0]
      move({ scale: view.scale, x: view.x - x, y: view.y - y })
    }

    function key(event: KeyboardEvent) {
      // With these, + and - zoom the page.
      if (event.ctrlKey || event.metaKey || event.altKey) return
      const by = arrowPans[event.key]
      if (by) move({ ...view, x: view.x + by.x, y: view.y + by.y }, true)
      else if (event.key === "+" || event.key === "=") zoom(1)
      else if (event.key === "-") zoom(-1)
      else if (event.key === "0") fit()
      else return
      event.preventDefault()
    }

    /** Where the page was when Tab was pressed. */
    let pageTop: number | undefined

    function noteTab(event: KeyboardEvent) {
      pageTop = event.key === "Tab" ? window.scrollY : undefined
    }

    function focus({ target }: FocusEvent) {
      if (!layout || !(target instanceof HTMLElement)) return
      if (!target.matches(":focus-visible")) return
      const id = target.closest<HTMLElement>("[data-node]")?.dataset.node
      const box = id ? layout.boxes.get(id) : undefined
      if (!box) return
      const next = revealed(view, size, box)
      if (!isSame(next, view)) move(next)
      // The browser has scrolled the page to where the node was before it moved.
      if (pageTop === undefined) return
      window.scrollTo({ top: pageTop, behavior: "instant" })
      target.scrollIntoView({ block: "nearest", behavior: "instant" })
      pageTop = undefined
    }

    // Safari zooms the page unless these are cancelled. On a Mac they are also
    // all that a pinch on a touchpad sends; on iOS the pointers come too.
    let gestureScale = 1
    function gestureStart(event: Event) {
      event.preventDefault()
      gestureScale = 1
    }
    function gestureChange(event: Event) {
      event.preventDefault()
      if (pointers.size > 0) return
      const gesture = event as GestureEvent
      move(scaled(gesture.scale / gestureScale, inCanvas(gesture)))
      gestureScale = gesture.scale
    }

    window.addEventListener("keydown", noteTab, { signal, capture: true })
    surface.addEventListener("pointerdown", press, { signal })
    surface.addEventListener("pointermove", drag, { signal })
    surface.addEventListener("pointerup", release, { signal })
    surface.addEventListener("pointercancel", release, { signal })
    surface.addEventListener("click", click, { signal, capture: true })
    surface.addEventListener("dblclick", doubleClick, { signal })
    surface.addEventListener("focusin", focus, { signal })
    // Once the drawing rests, a tooltip finds its final place.
    surface.addEventListener(
      "transitionend",
      () => surface.dispatchEvent(new Event("scroll")),
      { signal }
    )
    area.addEventListener("wheel", wheel, { signal, passive: false })
    area.addEventListener("keydown", key, { signal })
    area.addEventListener("gesturestart", gestureStart, { signal })
    area.addEventListener("gesturechange", gestureChange, { signal })

    const observer = new ResizeObserver(() =>
      resize({ width: surface.clientWidth, height: surface.clientHeight })
    )
    observer.observe(surface)
    // Without this, the first picture on the screen has the drawing in its corner.
    resize({ width: surface.clientWidth, height: surface.clientHeight })

    return () => {
      listeners.abort()
      observer.disconnect()
      canvas = drawing = null
      size = { width: 0, height: 0 }
    }
  }

  return { attach, show, zoom, fit }
}

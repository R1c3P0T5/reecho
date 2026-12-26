const mouseTolerance = 6
const touchTolerance = 8
/** Shorter than the long press that opens a context menu. */
const touchHoldMs = 400

const scrollEdge = 48
const scrollStep = 10

export type Position = { x: number; y: number }

type Drag = {
  /** The press has become a drag. */
  onLift: () => void
  /** Runs on every frame of the drag, because the page can scroll under a pointer at rest. */
  onFrame: (position: Position, moved: Position) => void
  onDrop: (position: Position) => void
  /** A lifted press was let go without having moved, which is a click. */
  onClick: () => void
  onCancel: () => void
}

// Safari on iOS ignores preventDefault() in listeners added after the touch
// began, unless one that is not passive was there before.
addEventListener("touchmove", () => {}, { passive: false })

/** Turns a press into a drag once a mouse moves or a finger rests. Returns a function that cancels it. */
export function followPress(press: PointerEvent, drag: Drag) {
  const isMouse = press.pointerType === "mouse"
  const start = { x: press.clientX, y: press.clientY }
  let position = start
  let lifted = false
  let moved = false
  let frame = 0
  const hold = isMouse ? undefined : setTimeout(lift, touchHoldMs)
  const listeners = new AbortController()
  const { signal } = listeners

  function lift() {
    // A change by somebody else can replace the pressed element before the lift.
    if (!(press.target as Node).isConnected) return stop()
    lifted = true
    drag.onLift()
    follow()
  }

  function follow() {
    if (moved) scrollNearEdge(position)
    drag.onFrame(position, {
      x: position.x - start.x,
      y: position.y - start.y,
    })
    frame = requestAnimationFrame(follow)
  }

  function stop() {
    if (lifted) ignoreClickOfPress()
    listeners.abort()
    clearTimeout(hold)
    cancelAnimationFrame(frame)
  }

  function cancel() {
    if (signal.aborted) return
    stop()
    if (lifted) drag.onCancel()
  }

  function move(event: PointerEvent) {
    if (event.pointerId !== press.pointerId) return
    position = { x: event.clientX, y: event.clientY }
    const distance = Math.hypot(position.x - start.x, position.y - start.y)
    moved ||= distance > (isMouse ? mouseTolerance : touchTolerance)
    if (lifted || !moved) return
    if (isMouse) lift()
    // The finger scrolls.
    else cancel()
  }

  function release(event: PointerEvent) {
    if (event.pointerId !== press.pointerId) return
    stop()
    if (!lifted) return
    if (moved) return drag.onDrop({ x: event.clientX, y: event.clientY })
    drag.onClick()
    // A browser sends no click after a press as long as this one can be.
    ;(press.target as HTMLElement).click()
  }

  function keepFromScrolling(event: Event) {
    if (lifted) event.preventDefault()
  }

  // A second finger takes the drag back.
  addEventListener(
    "pointerdown",
    (event) => {
      if (event.pointerId !== press.pointerId) cancel()
    },
    { signal }
  )
  // Touch events of an element that left the document do not reach the window.
  press.target?.addEventListener("touchmove", keepFromScrolling, {
    signal,
    passive: false,
  })
  addEventListener("pointermove", move, { signal })
  addEventListener("pointerup", release, { signal })
  addEventListener("pointercancel", cancel, { signal })
  addEventListener("blur", cancel, { signal })
  addEventListener("touchmove", keepFromScrolling, { signal, passive: false })
  addEventListener("contextmenu", keepFromScrolling, { signal })
  addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape") cancel()
    },
    { signal }
  )
  return cancel
}

/** The release after a lift also clicks, on whatever is under the pointer by then. */
function ignoreClickOfPress() {
  const listeners = new AbortController()
  const { signal } = listeners
  addEventListener(
    "click",
    (event) => {
      // The keyboard clicks without a press.
      if (event.detail === 0) return
      event.preventDefault()
      event.stopPropagation()
    },
    { signal, capture: true }
  )
  addEventListener("pointerdown", () => listeners.abort(), {
    signal,
    capture: true,
  })
}

/** Scrolls the nearest [data-drag-scroll] sideways while the pointer is at its edge. */
function scrollNearEdge({ x, y }: Position) {
  const area = document
    .elementFromPoint(x, y)
    ?.closest<HTMLElement>("[data-drag-scroll]")
  // An area with hidden overflow stays where it is.
  if (!area || getComputedStyle(area).overflowX === "hidden") return
  const { left, right } = area.getBoundingClientRect()
  if (x < left + scrollEdge) area.scrollLeft -= scrollStep
  if (x > right - scrollEdge) area.scrollLeft += scrollStep
}

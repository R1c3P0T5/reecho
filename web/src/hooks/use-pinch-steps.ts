import { type RefObject, useEffect, useEffectEvent } from "react"

import type { Position } from "@/pointer-drag"

/** Fingers that move this much farther apart, or as much closer, are one step. */
const spreadStep = 1.3
/** The same for Ctrl with the wheel, in pixels of `deltaY`. A notch of a mouse is more. */
const wheelStep = 40
/**
 * In milliseconds. After a step the wheel is ignored this long, so that one
 * gesture of a touchpad does not pass every level. A pause as long ends a gesture.
 */
const wheelRest = 250
const wheelLine = 16
/**
 * A step can move the map out from under a pointer at rest. A wheel that follows this soon, in
 * milliseconds, and this near, in pixels, is still for the map, not for the zoom of the page.
 */
const followTime = 1000
const followDistance = 4

/** Safari's event for a pinch, which TypeScript does not list. */
type GestureEvent = MouseEvent & { scale: number }

/**
 * Calls `onStep` for a pinch with two fingers on the element and for one on a touchpad,
 * or Ctrl or ⌘ with the wheel: 1 for apart, -1 for together. The page does not zoom meanwhile.
 */
export function usePinchSteps(
  area: RefObject<HTMLElement | null>,
  onStep: (by: 1 | -1, at: Position) => void
) {
  const step = useEffectEvent(onStep)

  useEffect(() => {
    const element = area.current
    if (!element) return
    const listeners = new AbortController()
    const { signal } = listeners
    const active = { signal, passive: false }

    /** The touches that began on the element. */
    const ours = new Set<number>()
    /** Those of them that were two at once, whose release must not click. */
    const pinched = new Set<number>()
    /** Between the two fingers at the last step. Unset with fewer. */
    let spread: number | undefined

    const fingers = (event: TouchEvent) =>
      [...event.touches].filter(({ identifier }) => ours.has(identifier))
    const distance = (a: Touch, b: Touch) =>
      Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)

    function start(event: TouchEvent) {
      const down = new Set([...event.touches].map((touch) => touch.identifier))
      for (const id of ours) if (!down.has(id)) ours.delete(id)
      for (const { identifier } of event.changedTouches) {
        ours.add(identifier)
        pinched.delete(identifier)
      }
      // A step can replace the touched element, whose events then reach only itself.
      const { target } = event
      target?.addEventListener("touchmove", move as EventListener, active)
      target?.addEventListener("touchend", end as EventListener, active)
      target?.addEventListener("touchcancel", end as EventListener, active)
      const [a, b] = fingers(event)
      if (!b) return
      for (const id of ours) pinched.add(id)
      spread = distance(a, b)
    }

    function move(event: TouchEvent) {
      const [a, b] = fingers(event)
      if (!b) return
      if (event.cancelable) event.preventDefault()
      const now = distance(a, b)
      if (!spread) {
        spread = now
        return
      }
      const ratio = now / spread
      if (ratio < spreadStep && ratio > 1 / spreadStep) return
      spread = now
      step(ratio > 1 ? 1 : -1, {
        x: (a.clientX + b.clientX) / 2,
        y: (a.clientY + b.clientY) / 2,
      })
    }

    function end(event: TouchEvent) {
      for (const { identifier } of event.changedTouches) {
        if (pinched.has(identifier) && event.cancelable) event.preventDefault()
        ours.delete(identifier)
      }
      spread = undefined
    }

    let turned = 0
    let steppedAt = -wheelRest
    /** The last turn that was for the map. */
    let last = { x: 0, y: 0, time: -followTime }

    function wheel(event: WheelEvent) {
      if (!event.ctrlKey && !event.metaKey) return
      const { clientX: x, clientY: y, timeStamp: now } = event
      const since = now - last.time
      const follows =
        since < followTime &&
        Math.hypot(x - last.x, y - last.y) <= followDistance
      if (!element?.contains(event.target as Node) && !follows) return
      event.preventDefault()
      last = { x, y, time: now }
      if (now - steppedAt < wheelRest) return
      const delta = event.deltaY * (event.deltaMode ? wheelLine : 1)
      if (since > wheelRest || delta * turned < 0) turned = 0
      turned += delta
      if (Math.abs(turned) < wheelStep) return
      step(turned < 0 ? 1 : -1, { x, y })
      steppedAt = now
      turned = 0
    }

    // Safari zooms the page unless these are cancelled. On a Mac they are also
    // all that a pinch on a touchpad sends; on iOS the touches come too.
    let scale = 1
    function gestureStart(event: Event) {
      event.preventDefault()
      scale = 1
    }
    function gestureChange(event: Event) {
      event.preventDefault()
      if (ours.size > 0) return
      const gesture = event as GestureEvent
      const ratio = gesture.scale / scale
      if (ratio < spreadStep && ratio > 1 / spreadStep) return
      scale = gesture.scale
      step(ratio > 1 ? 1 : -1, { x: gesture.clientX, y: gesture.clientY })
    }

    element.addEventListener("touchstart", start, active)
    element.addEventListener("touchmove", move, active)
    element.addEventListener("touchend", end, active)
    element.addEventListener("touchcancel", end, active)
    addEventListener("wheel", wheel, active)
    element.addEventListener("gesturestart", gestureStart, active)
    element.addEventListener("gesturechange", gestureChange, active)
    return () => listeners.abort()
  }, [area])
}

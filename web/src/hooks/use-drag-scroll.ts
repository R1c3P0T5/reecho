import { type MouseEvent, type PointerEvent, useRef } from "react"

/** A press that moves less than this far is a click. */
const slop = 4

/** Scrolls an element when a mouse drags it, also from a link, whose click stays a click. */
export function useDragScroll() {
  const press = useRef<{ x: number; y: number }>(undefined)
  /** Outlives the press, for the click that follows it. */
  const isDrag = useRef(false)
  const release = () => {
    press.current = undefined
  }

  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      isDrag.current = false
      const element = event.currentTarget
      // A tooltip is drawn outside the element, and its events arrive here too.
      if (!element.contains(event.target as Node)) return
      const { offsetX, offsetY } = event.nativeEvent
      const isOnScrollbar =
        event.target === element &&
        (offsetX >= element.clientWidth || offsetY >= element.clientHeight)
      if (event.pointerType !== "mouse" || event.button !== 0) return
      if (isOnScrollbar) return
      press.current = { x: event.clientX, y: event.clientY }
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const from = press.current
      if (!from) return
      const element = event.currentTarget
      const [dx, dy] = [event.clientX - from.x, event.clientY - from.y]
      if (!isDrag.current) {
        if (Math.hypot(dx, dy) < slop) return
        isDrag.current = true
        element.setPointerCapture(event.pointerId)
      }
      element.scrollLeft -= dx
      element.scrollTop -= dy
      from.x = event.clientX
      from.y = event.clientY
    },
    onPointerUp: release,
    onPointerCancel: release,
    // Before the drag starts, a release outside the element goes unnoticed.
    onPointerOut: (event: PointerEvent<HTMLElement>) => {
      const element = event.currentTarget
      if (element.hasPointerCapture(event.pointerId)) return
      if (!element.contains(event.relatedTarget as Node | null)) release()
    },
    onClickCapture: (event: MouseEvent) => {
      // A click from the keyboard has no detail.
      if (!isDrag.current || event.detail === 0) return
      event.preventDefault()
      event.stopPropagation()
    },
  }
}

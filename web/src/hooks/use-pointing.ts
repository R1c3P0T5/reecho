import { type PointerEvent, useEffect, useRef, useState } from "react"

/** A pointer that rests this long, in milliseconds, is no longer pointing. */
const idleLimit = 10_000

/** Tells whether a mouse points at an element: over it, lately moved, in a window that is in use. */
export function usePointing() {
  const [isPointing, setIsPointing] = useState(false)
  const idle = useRef<number>(undefined)

  useEffect(() => {
    const stop = () => setIsPointing(false)
    window.addEventListener("blur", stop)
    document.addEventListener("visibilitychange", stop)
    return () => {
      window.removeEventListener("blur", stop)
      document.removeEventListener("visibilitychange", stop)
      window.clearTimeout(idle.current)
    }
  }, [])

  const point = ({ pointerType }: PointerEvent) => {
    if (pointerType !== "mouse") return
    window.clearTimeout(idle.current)
    idle.current = window.setTimeout(() => setIsPointing(false), idleLimit)
    setIsPointing(true)
  }

  return {
    isPointing,
    pointing: {
      onPointerEnter: point,
      // In the capture phase, so that it stands beside the handler of a drag.
      onPointerMoveCapture: point,
      onPointerLeave: () => setIsPointing(false),
    },
  }
}

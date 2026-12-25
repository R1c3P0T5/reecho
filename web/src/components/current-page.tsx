import { type ReactNode, useLayoutEffect, useRef } from "react"
import { useNavigation } from "react-router"

/** Takes no input while the next page loads, which would lose what is typed here. */
export function CurrentPage({ children }: { children: ReactNode }) {
  const isNavigating = useNavigation().state !== "idle"
  const focused = useRef<Element>(null)

  // The browser takes the focus away from inert content only later.
  useLayoutEffect(() => {
    if (isNavigating) focused.current = document.activeElement
    else if (document.activeElement === document.body) returnFocus()

    // Without an effect if the next page has replaced the element.
    function returnFocus() {
      if (focused.current instanceof HTMLElement) {
        focused.current.focus({ preventScroll: true })
      }
    }
  }, [isNavigating])

  return <div inert={isNavigating}>{children}</div>
}

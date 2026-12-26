import {
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import { useLocation } from "react-router"

type Entry = {
  /** The history entry of the page. */
  at: string
  /** The height that stays in the page, so that it does not scroll. */
  height: number
  scrollY: number
}

/**
 * Lets an element cover the window in its place in the page, with the whole screen where the browser
 * allows it. The caller styles the element; `placeholder` is what holds it in the page.
 */
export function useFullScreen(
  placeholder: RefObject<HTMLElement | null>,
  button: RefObject<HTMLElement | null>
) {
  const { key: here } = useLocation()
  const [entry, setEntry] = useState<Entry>()
  // A navigation ends it.
  if (entry && entry.at !== here) setEntry(undefined)
  const isFull = entry?.at === here
  /** Where the page was, for a return that the user asks for. */
  const returnTo = useRef<number>(undefined)
  const wanted = useRef(false)

  function leave() {
    returnTo.current = entry?.scrollY
    setEntry(undefined)
  }

  function toggle() {
    if (isFull) return leave()
    const height = placeholder.current?.offsetHeight ?? 0
    setEntry({ at: here, height, scrollY: window.scrollY })
    wanted.current = true
    // The whole page, so that tooltips, which are drawn in its body, still show.
    // Not every browser can, and then the element fills the window alone.
    document.documentElement
      .requestFullscreen?.()
      .then(() => {
        if (!wanted.current) return document.exitFullscreen()
      })
      .catch(() => {})
  }

  const leaveLatest = useRef(leave)
  useLayoutEffect(() => {
    leaveLatest.current = leave
  })

  useEffect(() => {
    const element = placeholder.current
    if (!isFull || !element) return
    const restore = inertAround(element)
    const root = document.documentElement
    root.style.overflow = "hidden"
    const listeners = new AbortController()
    const { signal } = listeners
    document.addEventListener(
      "fullscreenchange",
      () => {
        if (!document.fullscreenElement) leaveLatest.current()
      },
      { signal }
    )
    // Before the tooltip or dialog that the key closes has gone.
    window.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Tab") return wrapTab(element, event)
        if (event.key !== "Escape" || event.isComposing) return
        if (document.querySelector("[data-base-ui-portal] [data-open]")) return
        leaveLatest.current()
      },
      { signal, capture: true }
    )
    const focusTarget = button.current
    return () => {
      wanted.current = false
      listeners.abort()
      restore()
      root.style.overflow = ""
      const exited = document.fullscreenElement
        ? document.exitFullscreen().catch(() => {})
        : Promise.resolve()
      const top = returnTo.current
      returnTo.current = undefined
      if (top === undefined) return
      exited.then(() =>
        requestAnimationFrame(() => {
          window.scrollTo({ top, behavior: "instant" })
          focusTarget?.focus({ preventScroll: true })
        })
      )
    }
  }, [isFull, placeholder, button])

  return { isFull, height: isFull ? entry.height : undefined, toggle }
}

/** Keeps Tab in the element, which would go on to the browser from either end. */
function wrapTab(element: HTMLElement, event: KeyboardEvent) {
  const from = document.activeElement
  // A dialog above the element keeps its own focus.
  if (from?.closest("[data-base-ui-portal]")) return
  const stops = [
    ...element.querySelectorAll<HTMLElement>(
      "a[href], button:not(:disabled), [tabindex]"
    ),
  ].filter((each) => each.tabIndex >= 0)
  const [first, last] = [stops[0], stops.at(-1)]
  if (element.contains(from) && from !== (event.shiftKey ? first : last)) return
  event.preventDefault()
  ;(event.shiftKey ? last : first)?.focus()
}

/** Puts everything beside and above the element out of reach, and returns what undoes it. */
function inertAround(element: HTMLElement) {
  const made: HTMLElement[] = []
  for (
    let node = element;
    node !== document.body && node.parentElement;
    node = node.parentElement
  ) {
    for (const other of node.parentElement.children) {
      if (other === node || !(other instanceof HTMLElement)) continue
      // Tooltips and dialogs lie above the element.
      if (other.inert || other.hasAttribute("data-base-ui-portal")) continue
      other.inert = true
      made.push(other)
    }
  }
  return () => {
    for (const other of made) other.inert = false
  }
}

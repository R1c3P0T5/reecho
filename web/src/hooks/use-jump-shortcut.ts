import { useEffect } from "react"

import { useStableCallback } from "@/hooks/use-stable-callback"
import { isComposing, shortcutKey } from "@/shortcut"

// Those that are closing do not count.
const modalDialogs = '[data-slot$="dialog-content"]:not([data-closed])'

/** Ctrl+K or ⌘K opens and closes the search. Over another dialog it does nothing. */
export function useJumpShortcut(
  open: boolean,
  onOpenChange: (open: boolean) => void
) {
  const toggle = useStableCallback((event: KeyboardEvent) => {
    // The markdown editor takes the keys for a link.
    if (event.defaultPrevented || isComposing(event)) return
    if (shortcutKey(event) !== "K") return
    // The browser would move to its own search.
    event.preventDefault()
    if (event.repeat || (!open && document.querySelector(modalDialogs))) return
    onOpenChange(!open)
  })
  useEffect(() => {
    addEventListener("keydown", toggle)
    return () => removeEventListener("keydown", toggle)
  }, [toggle])
}

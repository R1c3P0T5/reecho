import { useEffect, useRef, useState, useSyncExternalStore } from "react"

import { storeChoice, storedChoice } from "@/stored-choice"

export const sidebarModes = ["expanded", "hover", "collapsed"] as const
export type SidebarMode = (typeof sidebarModes)[number]

const wideViewport = matchMedia("(min-width: 1280px)")

function subscribe(listener: () => void) {
  wideViewport.addEventListener("change", listener)
  return () => wideViewport.removeEventListener("change", listener)
}

export function useSidebarMode() {
  const isWideViewport = useSyncExternalStore(
    subscribe,
    () => wideViewport.matches
  )
  const [chosen, setChosen] = useState(() =>
    storedChoice("sidebar", sidebarModes)
  )
  const mode = chosen ?? (isWideViewport ? "expanded" : "hover")
  const lastNarrow = useRef<SidebarMode>("hover")

  function changeMode(next: SidebarMode) {
    setChosen(next)
    storeChoice("sidebar", next)
  }

  useEffect(() => {
    if (mode !== "expanded") lastNarrow.current = mode

    function toggle(event: KeyboardEvent) {
      // The Markdown editor makes text bold with the same keys.
      if (event.defaultPrevented) return
      const modifier = event.ctrlKey || event.metaKey
      if (!modifier || event.shiftKey || event.key.toLowerCase() !== "b") return
      event.preventDefault()
      changeMode(mode === "expanded" ? lastNarrow.current : "expanded")
    }
    addEventListener("keydown", toggle)
    return () => removeEventListener("keydown", toggle)
  })

  return [mode, changeMode] as const
}

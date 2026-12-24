import { useEffect, useRef, useState, useSyncExternalStore } from "react"

import { storeChoice, storedChoice } from "@/stored-choice"

export const sidebarModes = ["expanded", "hover", "collapsed"] as const
export type SidebarMode = (typeof sidebarModes)[number]

const roomy = matchMedia("(min-width: 1280px)")

function subscribe(listener: () => void) {
  roomy.addEventListener("change", listener)
  return () => roomy.removeEventListener("change", listener)
}

export function useSidebarMode() {
  const isRoomy = useSyncExternalStore(subscribe, () => roomy.matches)
  const [chosen, setChosen] = useState(() =>
    storedChoice("sidebar", sidebarModes)
  )
  const mode = chosen ?? (isRoomy ? "expanded" : "hover")
  const lastNarrow = useRef<SidebarMode>("hover")

  function changeMode(next: SidebarMode) {
    setChosen(next)
    storeChoice("sidebar", next)
  }

  useEffect(() => {
    if (mode !== "expanded") lastNarrow.current = mode

    function toggle(event: KeyboardEvent) {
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

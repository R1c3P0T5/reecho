import { useSyncExternalStore } from "react"

import { storeChoice, storedChoice } from "@/stored-choice"

const sidebarModes = ["expanded", "hover", "collapsed"] as const
type SidebarMode = (typeof sidebarModes)[number]

const wideViewport = matchMedia("(min-width: 1280px)")
const listeners = new Set<() => void>()
// Kept here too, because the browser can block storage.
let chosen = storedChoice("sidebar", sidebarModes)

function subscribe(listener: () => void) {
  listeners.add(listener)
  wideViewport.addEventListener("change", listener)
  return () => {
    listeners.delete(listener)
    wideViewport.removeEventListener("change", listener)
  }
}

function currentMode(): SidebarMode {
  return chosen ?? (wideViewport.matches ? "expanded" : "collapsed")
}

function changeMode(next: SidebarMode) {
  chosen = next
  storeChoice("sidebar", next)
  for (const listener of listeners) listener()
}

export function useSidebarMode() {
  return [useSyncExternalStore(subscribe, currentMode), changeMode] as const
}

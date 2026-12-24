import { useSyncExternalStore } from "react"

/** The width from which page-split has two columns. */
const wide = matchMedia("(min-width: 80rem)")

function subscribe(listener: () => void) {
  wide.addEventListener("change", listener)
  return () => wide.removeEventListener("change", listener)
}

export const useIsWide = () =>
  useSyncExternalStore(subscribe, () => wide.matches)
